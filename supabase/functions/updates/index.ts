// Self-hosted Expo Updates (protocol v1) server: the app asks on launch, we answer with the
// latest manifest published for its runtime version (scripts/publish-update.mjs writes it).
const STORAGE = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/updates`;

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const platform = req.headers.get("expo-platform") ?? url.searchParams.get("platform");
  const runtime = req.headers.get("expo-runtime-version") ?? url.searchParams.get("runtime-version");
  if (!platform || !runtime || !/^[\w.-]+$/.test(runtime) || !/^(ios|android)$/.test(platform)) {
    return new Response("missing expo-platform / expo-runtime-version", { status: 400 });
  }
  const res = await fetch(`${STORAGE}/${runtime}/${platform}/manifest.json?t=${Date.now()}`);
  // Nothing published for this binary yet: 404 keeps the app on its embedded bundle.
  if (!res.ok) return new Response("no update", { status: 404 });
  return new Response(await res.text(), {
    headers: {
      "content-type": "application/expo+json",
      "expo-protocol-version": "1",
      "expo-sfv-version": "0",
      "cache-control": "private, max-age=0",
    },
  });
});
