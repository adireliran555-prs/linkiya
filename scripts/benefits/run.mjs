// Nightly benefits ingest: club catalog → each source → AI/regex rules → Supabase.
// Usage: node scripts/benefits/run.mjs [source ...]   (default: all)
import fs from 'node:fs';

import { ingestClub, upsertClubs } from './lib.mjs';
import { rewards } from './sources/amex.mjs';
import { merchants } from './sources/calextra.mjs';
import { sale } from './sources/htzone.mjs';
import { campaigns, mobileDiscounts } from './sources/max.mjs';

const SOURCES = {
  'max-campaigns': { club: 'max', run: () => campaigns() },
  'max-mobile': { club: 'max', run: () => mobileDiscounts() },
  amex: { club: 'amex', run: () => rewards() },
  calextra: { club: 'cal', run: () => merchants() },
  hitechzone: { club: 'hitechzone', run: () => sale() },
};

// Plug-in collectors: any sources/*.mjs exporting `club` + `collect()` (one file per club source).
for (const f of fs.readdirSync(new URL('./sources/', import.meta.url))) {
  if (!f.endsWith('.mjs')) continue;
  const m = await import(new URL(`./sources/${f}`, import.meta.url));
  if (m.club && typeof m.collect === 'function') SOURCES[f.replace(/\.mjs$/, '')] = { club: m.club, run: () => m.collect(), cloudOk: m.cloudOk !== false };
}

const clubs = JSON.parse(fs.readFileSync(new URL('./clubs.json', import.meta.url)));
await upsertClubs(clubs.map((c) => ({ card_tied: null, site: null, ...c, active: true })));
console.log(`clubs: ${clubs.length}`);

// Some sites only answer Israeli IPs; those run from a local machine, not the nightly cloud job.
// `--local` = only the Israel-only sources (run from an Israeli network).
const args = process.argv.slice(2);
const wanted = args.includes('--local')
  ? Object.keys(SOURCES).filter((k) => SOURCES[k].cloudOk === false)
  : args.length
  ? args
  : Object.keys(SOURCES).filter((k) => !(process.env.GITHUB_ACTIONS && SOURCES[k].cloudOk === false));
const report = [];
for (const name of wanted) {
  const s = SOURCES[name];
  if (!s) continue;
  try {
    const rows = await s.run();
    console.log(`${name}: fetched ${rows.length}`);
    if (!rows.length) throw new Error('0 rows — parser may be broken');
    // Each source owns its `name:` prefix, so a failed or partial source never hides another's benefits.
    await ingestClub(s.club, rows.map((r) => ({ ...r, source_id: `${name}:${r.source_id}` })), `${name}:`);
    report.push(`✓ ${name}: ${rows.length}`);
  } catch (e) {
    console.error(`${name} failed:`, e.message);
    report.push(`✗ ${name}: ${e.message}`);
  }
}
console.log('\n' + report.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Benefits ingest\n\n${report.map((r) => `- ${r}`).join('\n')}\n`);
// One flaky site shouldn't page anyone; several failing at once means something is really broken.
const failed = report.filter((r) => r.startsWith('✗')).length;
if (failed >= 3 || (failed && failed === report.length)) process.exitCode = 1;
