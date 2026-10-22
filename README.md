# לינקייה (Linkiya)

כל הקישורים, המתכונים והקופונים — במקום אחד. Hebrew iPhone app that replaces "saving links in WhatsApp groups".

- **App:** Expo SDK 57 + expo-router (`src/app`), Hebrew RTL forced.
- **Backend:** Supabase project `uhxzztcdoteqflpqoetf` (Frankfurt, free tier) — schema in `supabase/migrations`, link-preview function in `supabase/functions/unfurl`.
- **Share from Instagram:** iOS share extension (patched `expo-share-intent`, see `patches/`) opens `linkiya://save?url=…`. No App Group, so it works with a free Apple ID.
- **WhatsApp import:** WhatsApp → group → Export chat → Without media → Linkiya (opens the .zip as a document), or pick the file in-app.

## Build & install (free)
1. GitHub → Actions → "iOS build (unsigned .ipa)" → Run. Download `Linkiya.ipa` from the release.
2. Install with [Sideloadly](https://sideloadly.io) or AltStore using a free Apple ID. Re-sign every 7 days (AltStore can auto-refresh over Wi-Fi).

## Dev
```bash
npm install            # applies patches/ via postinstall
npx expo start --web   # quick UI check (share extension is iOS-only)
supabase db push       # migrations
supabase functions deploy unfurl --use-api
```

## Benefits data
- Nightly GitHub Action (`.github/workflows/benefits.yml`) refreshes most clubs.
- Tov+ and Pais Plus only answer Israeli IPs: refresh them from an Israeli network with
  `npm run benefits:local` (needs `.env.benefits` with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY).

## Updates
- **Over the air (automatic):** pushing app code to `main` runs `.github/workflows/ota.yml`, which publishes to our
  self-hosted update server (`supabase/functions/updates` + Storage bucket `updates`). Phones pick it up on next launch.
- **New .ipa (manual install):** needed only when native code changes. Bump `runtimeVersion` in `app.json`, then tag `vX.Y.Z`.
