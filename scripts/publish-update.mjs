// Publish an over-the-air JS update to our self-hosted update server (Supabase Storage + the
// `updates` edge function). Phones running a binary with the same runtimeVersion pick it up on
// next launch. Usage: node --env-file=.env.benefits scripts/publish-update.mjs  (CI passes env).
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !KEY) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY required');

const app = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
const runtime = app.runtimeVersion;
const platform = 'ios';
const dist = 'dist-update';

fs.rmSync(dist, { recursive: true, force: true });
execSync(`npx expo export --platform ${platform} --output-dir ${dist}`, { stdio: 'inherit' });
const expoConfig = JSON.parse(execSync('npx expo config --json --type public', { encoding: 'utf8' }));
const meta = JSON.parse(fs.readFileSync(path.join(dist, 'metadata.json'), 'utf8')).fileMetadata[platform];

const b64url = (buf) => crypto.createHash('sha256').update(buf).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ttf: 'font/ttf', otf: 'font/otf', svg: 'image/svg+xml', json: 'application/json' };

const updateId = crypto.randomUUID();
const base = `${runtime}/${updateId}`;
const publicUrl = (p) => `${SUPABASE_URL}/storage/v1/object/public/updates/${p}`;

async function upload(p, body, contentType) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/updates/${p}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, apikey: KEY, 'Content-Type': contentType, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
    body,
  });
  if (!res.ok) throw new Error(`upload ${p}: ${res.status} ${await res.text()}`);
}

async function asset(file, ext, isLaunch) {
  const buf = fs.readFileSync(path.join(dist, file));
  const dest = `${base}/${file}`;
  const contentType = isLaunch ? 'application/javascript' : MIME[ext] ?? 'application/octet-stream';
  await upload(dest, buf, contentType);
  return { hash: b64url(buf), key: md5(buf), contentType, fileExtension: isLaunch ? '.bundle' : `.${ext}`, url: publicUrl(dest) };
}

const launchAsset = await asset(meta.bundle, 'hbc', true);
const assets = [];
for (const a of meta.assets) assets.push(await asset(a.path, a.ext, false));

const manifest = { id: updateId, createdAt: new Date().toISOString(), runtimeVersion: runtime, launchAsset, assets, metadata: {}, extra: { expoClient: expoConfig } };
await upload(`${runtime}/${platform}/manifest.json`, JSON.stringify(manifest), 'application/json');
console.log(`Published update ${updateId} for runtime ${runtime} (${assets.length} assets)`);
