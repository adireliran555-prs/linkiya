# לינקייה (Linkiya) — Design Spec v1

Hebrew RTL iPhone app (Expo / React Native). Target: iPhone 375–430pt wide. Engineers implement directly from this doc.

**Naming decisions**
- Collection = **אוסף** (pl. **אוספים**). Clearer than "קבוצה" (which reads as WhatsApp group / people) and warmer than "תיקייה".
- Item = **שמירה** in copy where natural ("3 שמירות"), technical name `item`.
- Coupon = **קופון**, Note = **פתק**.

---

## 1. Brand

### 1.1 Personality
Warm, tidy, everyday. A friend who keeps your stuff in order without lecturing. No tech jargon, no exclamation-mark overload (max one per screen). Visual mood: soft paper-white surfaces, one confident coral accent, colorful collections carry the joy — chrome stays calm.

### 1.2 Color tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FAF7F4` | `#141216` | App background |
| `surface` | `#FFFFFF` | `#1E1B21` | Cards, sheets |
| `surfaceAlt` | `#F2EDE8` | `#29252C` | Inputs, chips (idle), skeletons |
| `border` | `#E6DFD8` | `#38333C` | Hairlines, input borders |
| `textPrimary` | `#1F1B24` | `#F5F1EE` | Titles, body |
| `textSecondary` | `#6B6470` | `#A8A1AC` | Meta, site name, timestamps |
| `textTertiary` | `#9C95A0` | `#77717B` | Placeholders, disabled |
| `primary` | `#D6453D` | `#FF6B5E` | CTAs, active tab, links |
| `primaryPressed` | `#B8372F` | `#E85A4E` | Pressed state |
| `primarySoft` | `#FCE7E4` | `#3A2220` | Selected chip bg, toast accent |
| `onPrimary` | `#FFFFFF` | `#1A0F0E` | Text on primary |
| `success` | `#1F9D63` | `#3DD68C` | Saved, copied |
| `warning` | `#D98A00` | `#FFB84D` | Expiring soon |
| `danger` | `#C9302C` | `#FF5C57` | Delete, expired, errors |
| `overlay` | `rgba(20,16,24,0.40)` | `rgba(0,0,0,0.60)` | Sheet backdrop |
| `pin` | `#F5B400` | `#FFC93D` | Pin icon fill |

Platform brand dots (type badges, filters): Instagram `#E1306C`, Facebook `#1877F2`, TikTok `#111111` (dark: `#F5F5F5`), YouTube `#FF0000`, Web `#6B6470`, Coupon `#D98A00`, Note `#7C5CC4`.

### 1.3 Collection palette (10)
Each has `tint` (card bg, light) / `tintDark` (card bg, dark) / `solid` (icon circle, accent bar, selected chip border).

| key | name | tint | tintDark | solid |
|---|---|---|---|---|
| `coral` | אלמוג | `#FDE4E1` | `#3B2321` | `#E5574F` |
| `tangerine` | מנדרינה | `#FEEBD9` | `#3B2A1C` | `#F08A24` |
| `sun` | שמש | `#FFF4CC` | `#3A3319` | `#E0B000` |
| `olive` | זית | `#ECF1D9` | `#2C3220` | `#7D9A2F` |
| `mint` | מנטה | `#DDF5EA` | `#1D3329` | `#2FA36F` |
| `teal` | טורקיז | `#D9F1F2` | `#1B3133` | `#1E9AA0` |
| `sky` | שמיים | `#DDEBFD` | `#1D2A3B` | `#3B82F6` |
| `lavender` | לבנדר | `#EAE3FB` | `#2A2439` | `#7C5CC4` |
| `rose` | ורד | `#FBE1EE` | `#3A2130` | `#D9468F` |
| `stone` | אבן | `#ECE8E4` | `#2B2826` | `#7A706A` |

### 1.4 Default emoji per topic (suggested on create / import by keyword match)

| Topic keywords (he) | Emoji | Default color |
|---|---|---|
| מתכונים, אוכל, בישול, אפייה | 🍲 (alt 🧁) | `tangerine` |
| קניות, שופינג, בגדים, אופנה | 🛍️ | `rose` |
| קופונים, הנחות, מבצעים | 🏷️ | `sun` |
| ילדים, הורות, פעילויות | 🧸 | `sky` |
| בית, עיצוב, ניקיון, DIY | 🏡 | `olive` |
| טיולים, חופשה, נופש | ✈️ | `teal` |
| בריאות, כושר, ספורט | 🧘‍♀️ | `mint` |
| יופי, טיפוח, איפור | 💄 | `coral` |
| מתנות, ימי הולדת | 🎁 | `lavender` |
| ספרים, סדרות, סרטים | 📚 | `stone` |
| fallback | 🔖 | rotate palette |

Emoji picker: native-feel grid of ~60 curated emojis (above + 🌿🐶💡🎉🍷☕️💍👶🏖️🧺🪴📌💰🎨🎵🧠🥗🍰🛒👗👟🏠🧹🚗🗺️⛺️🎂📝❤️⭐️) with a "עוד" button opening the system emoji keyboard via a hidden single-char TextInput.

### 1.5 Typography — Rubik (expo-google-fonts: `Rubik_400Regular`, `500Medium`, `600SemiBold`, `700Bold`)

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 28 / 34 | 700 | Onboarding hero, empty-state titles |
| `title1` | 22 / 28 | 700 | Screen titles (large header) |
| `title2` | 18 / 24 | 600 | Sheet titles, section headers |
| `headline` | 16 / 22 | 600 | Card titles, list item titles |
| `body` | 16 / 24 | 400 | Body, inputs |
| `callout` | 15 / 20 | 500 | Buttons, chips |
| `footnote` | 13 / 18 | 400 | Meta, site name, timestamps |
| `caption` | 11 / 14 | 500 | Badges, counts |
| `code` | 20 / 24 | 700, `letterSpacing: 1.5` | Coupon code (Rubik; render LTR) |

Respect Dynamic Type: `allowFontScaling` on, `maxFontSizeMultiplier: 1.4` for chips/badges/tab labels.

### 1.6 Spacing, radii, shadows
- Spacing scale (pt): `xxs 2, xs 4, sm 8, md 12, lg 16, xl 20, xxl 24, xxxl 32, huge 48`. Screen side gutter = `lg` (16). Gap between cards = `md` (12).
- Radii: `sm 8` (badges, small chips), `md 12` (inputs, buttons, thumbnails), `lg 16` (cards), `xl 24` (sheets top corners, collection tiles), `full 999` (avatars, pills, FAB).
- Hit targets ≥ 44×44.
- Shadows (light only; dark uses `border` 1px instead):
  - `card`: `shadowColor #1F1B24, opacity 0.06, radius 12, offset {0,4}`, `elevation 2`
  - `raised` (FAB, toast): `opacity 0.14, radius 20, offset {0,8}`, `elevation 6`
  - `sheet`: `opacity 0.10, radius 24, offset {0,-4}`

### 1.7 App icon (1024×1024, draw as SVG)
1. Background: rounded square (iOS masks it; draw full 1024 square). Linear gradient top-left→bottom-right `#FF7A6B` → `#D6453D`.
2. Glyph: a **bookmark ribbon** shape, white `#FFFFFF`, centered: rect x=332 y=220 w=360 h=520, top corners r=56, bottom edge is a V-notch whose tip is at (512, 640) and outer bottom corners at (332,760) and (692,760). (Path: `M388 220 H636 Q692 220 692 276 V760 L512 640 L332 760 V276 Q332 220 388 220 Z`.)
3. Inside the ribbon: a **chain link** in coral `#D6453D`, two interlocking rounded rectangles (stroke only, stroke-width 44, round caps), each 150×84 r=42, rotated −45° about the ribbon center (512, 420), offset ±48 along the rotated axis so they overlap by ~1/3.
4. Small accent: sun-yellow `#FFC93D` circle r=40 at (700, 236) overlapping the ribbon's top-left corner (in RTL reading, the "start" corner) — reads as a "new saved" dot.
No text in icon. Monochrome/tinted iOS 18 variant: ribbon + link only.

---

## 2. Information Architecture & Navigation

```
Auth stack: Welcome → Email → Code
Main (Tab bar, 3 tabs + center FAB)
 ├─ בית (Home)         → Collection detail → Item detail sheet
 │                                          → Collection settings → Members / Invite
 ├─ חיפוש (Search)     → Item detail sheet
 ├─ קופונים (Coupons)  → Item detail sheet
 └─ [FAB +] Add sheet: הדבקת קישור · קופון · פתק · אוסף חדש · ייבוא מוואטסאפ
Modals (full-screen stack): Save-to (share intent), WhatsApp import, Join-by-code, Profile/settings
Deep links: linkiya://join/{code}, https://linkiya.app/j/{code}, linkiya://share (from extension)
```

**Why a tab bar:** 3 destinations used daily (browse, find, use a coupon at checkout) must be one thumb tap away; search is the #1 retrieval behavior replacing WhatsApp scroll. Bottom tabs keep everything in the thumb zone at 375pt. Coupons gets a tab because its use moment is time-critical (at the register / checkout). Profile is NOT a tab — avatar button at the top of Home (low frequency).

**Tab bar spec:** height 49 + safe area; `surface` bg with top hairline `border`; icons 26pt (SF Symbols via `expo-symbols`: `house`, `magnifyingglass`, `tag`), label `caption`. Active = `primary`, idle = `textTertiary`. Center FAB: 56pt circle `primary`, white `plus` 24pt, `raised` shadow, raised 12pt above bar. In RTL, tab order right→left: בית, חיפוש, [＋], קופונים. (Use `flexDirection: 'row'` with RTL enabled — do not reverse manually.)

---

## 3. Screens

Global states:
- **Loading:** skeletons (surfaceAlt blocks, shimmer 1.2s loop, opacity 0.5↔1) — never spinners on full screens. Spinners only inside buttons.
- **Offline:** top banner `surfaceAlt`, `footnote`: `offline.banner`. Saves queue locally and sync; queued items show a small clock badge.
- **Error (generic):** inline card with icon `exclamationmark.triangle`, `error.generic.title`, `error.generic.body`, button `action.retry`.

### 3.1 Onboarding / Login
**Welcome** — purpose: one-line value + start.
Top→bottom: safe area · 48 · illustration (stacked 3 tilted collection tiles: 🍲 tangerine, 🛍️ rose, ✈️ teal, 160pt tall) · 32 · `display` `onb.title` · 8 · `body` secondary `onb.subtitle` · flex · primary button full-width `onb.cta` · 12 · `footnote` `onb.terms` (links underlined) · 16 + safe area.

**Email** — large title `auth.email.title`, `auth.email.subtitle`. Input (LTR, `keyboardType="email-address"`, `autoCapitalize="none"`, `textContentType="emailAddress"`, autofocus), placeholder `auth.email.placeholder`. Button `auth.email.cta` pinned above keyboard (`KeyboardAvoidingView`), disabled until regex-valid. Error inline under input in `danger` `footnote`.

**Code** — title `auth.code.title`, subtitle `auth.code.subtitle` with email interpolated (email wrapped in LTR isolate). 6 boxes 48×56, `md` radius, `surfaceAlt`, active box 2pt `primary` border; single hidden TextInput `textContentType="oneTimeCode"`, `keyboardType="number-pad"`, boxes laid out **LTR** (digits order left→right). Auto-submit on 6th digit. Under: `auth.code.resend` (disabled with countdown `auth.code.resendIn` 30s) · `auth.code.changeEmail`. Wrong code: boxes shake (see §5) + `auth.code.error`. Success → if first login and no collections → Home with starter suggestion row (see Home empty).

### 3.2 Home
Purpose: browse collections, jump back to recent.
Top→bottom:
1. Header row (56): start side `title1` `home.title` ("שלום, {name}" if name set else `home.titleNoName`); end side avatar 36 (initial on `primarySoft`) → Profile.
2. Search pill (tap → Search tab, focused): 44h, `surfaceAlt`, `full` radius, icon + `search.placeholder`.
3. **Pinned** row (only if any pinned): section header `home.pinned` · horizontal scroll of compact cards 140×168 (thumb 140×96 + 2-line title).
4. **Collections** header `home.collections` + end-side text button `home.sort` (menu: `sort.recent`, `sort.az`, `sort.manual`).
5. Grid 2 columns, gap 12, tile aspect 1:1.05: tile bg = collection `tint`, `xl` radius; top-start emoji in 44 circle of `solid` @ 15% alpha; bottom: `headline` name (1 line, ellipsis), `footnote` count `home.itemsCount`; top-end small stacked member avatars (if shared) and 📌 if pinned collection. Last tile: dashed-border "+ `home.newCollection`".
6. **Recent** header `home.recent` · vertical list of last 10 items (ItemRow, see 3.3).
Pull-to-refresh. Long-press tile → context menu: `menu.pin`/`menu.unpin`, `menu.edit`, `menu.share`, `menu.delete`.

Empty (no collections): illustration of empty tile · `home.empty.title` · `home.empty.body` · "starter chips" (tap creates collection instantly): 🍲 מתכונים, 🛍️ קניות, 🏷️ קופונים, 🧸 ילדים, 🏡 בית, ✈️ טיולים · secondary button `home.empty.import` (→ WhatsApp import) · tertiary `home.empty.howShare` (→ 3-step explainer sheet on using the share sheet).
Loading: 4 tile skeletons + 3 row skeletons.

### 3.3 Collection Detail
Purpose: see and act on everything in one collection.
1. Nav bar: back chevron (points right in RTL — see §6), center nothing, end: `person.2` (members/invite) and `ellipsis` (settings menu).
2. Hero (collapses on scroll into nav title): 64 emoji circle on `solid`@15%, `title1` name, `footnote` `collection.meta` ("{count} שמירות · {members} חברות/ים" → use `collection.metaShared`), member avatar stack (max 4 + "+N") tappable → Members.
3. Sticky filter bar (horizontal scroll chips, 32h, `full`): `filter.all`, then only types present: `type.instagram`, `type.facebook`, `type.tiktok`, `type.youtube`, `type.web`, `type.coupon`, `type.note`. Each chip has platform dot. End side: view toggle (`list.bullet` / `square.grid.2x2`), persisted per collection.
4. Content:
   - **List (default):** ItemRow 88h: thumb 72×72 `md` radius (start side) · title `headline` 2 lines · meta row: favicon 14 + site name `footnote` + "·" + relative date · end-side pin icon if pinned. Coupon row: tag icon on `sun` tint thumb, title = store, code in `code`-style 15pt pill + expiry badge. Note row: `lavender` thumb with first emoji or 📝, text 2 lines.
   - **Grid:** 2 cols, card = image 16:10 + title 2 lines + favicon/site. Pinned items always first with 📌 badge.
5. FAB stays (opens Add sheet pre-targeted to this collection).
Swipe actions on rows: see §5.
Empty: `collection.empty.title` · `collection.empty.body` · buttons `collection.empty.paste`, `collection.empty.howShare`.
Filter-empty: `collection.filterEmpty` + `filter.clear`.

### 3.4 Item Detail / Edit sheet
Bottom sheet (`@gorhom/bottom-sheet`), snap points 60% / 92%, `xl` top radius, grabber.
- **Link item:** large preview image 16:9 (tap → open URL) · title `title2` (editable inline) · favicon + site + domain (LTR) · primary button `item.open` (opens in-app browser `expo-web-browser`, or native app via universal link for IG/TikTok/YT/FB) · action row (4 icon buttons with labels): `item.share`, `item.copyLink`, `item.pin`/`item.unpin`, `item.move` · Note field: `item.note.placeholder` (multiline, auto-saves on blur, debounced 600ms) · Collection row ("נשמר ב־{emoji} {name}" → tap to move) · footer `footnote` `item.savedAt` + `item.savedBy` (shared collections) · destructive text button `item.delete`.
- **Coupon item:** store name `title2` · big code box (dashed `warning` border, `surfaceAlt`, `code` style, LTR) with `item.coupon.copy` button inside end side · expiry badge · discount/notes field · link field (optional store URL) · same action row.
- **Note item:** full-height multiline editor, `body`, autosave.
Edit fields save automatically; toast only on error. Delete → native confirm alert (`item.delete.confirm.*`) → undo toast 5s.

### 3.5 Add Sheet (from FAB)
Sheet 50%. Title `add.title`. Options list (each 56h, icon circle + label):
1. 🔗 `add.link` 2. 🏷️ `add.coupon` 3. 📝 `add.note` 4. ➕ `add.collection` 5. 💬 `add.import`
**Clipboard auto-detect:** on sheet open, `Clipboard.hasUrlAsync()` (no paste prompt). If true, top banner card: `add.clipboard.title` + button `add.clipboard.cta` → reads clipboard (iOS paste permission shown once) → goes to Save-to flow (3.6) with that URL. Don't re-offer the same URL twice (store hash).

**Paste link screen:** input LTR `keyboardType="url"`, placeholder `add.link.placeholder`, paste button inside input end side `add.link.pasteBtn`. On valid URL → fetch preview (debounce 400ms) → shows preview card → collection chips → `action.save`. Invalid: `add.link.invalid`.

**New coupon:** fields `coupon.store` (required), `coupon.code` (required, LTR, `autoCapitalize="characters"`), `coupon.discount` (optional, e.g. "20%"), `coupon.expiry` (date picker, optional, `he-IL` locale), `coupon.link` (optional), collection chips (default: a collection named קופונים if exists). CTA `action.save`.

**New note:** multiline + collection chips + `action.save`.

**New/Edit collection:** large emoji button (tap → picker) · name input `collection.name.placeholder` (auto-suggests emoji+color from §1.4 while typing, only if user hasn't picked manually) · color row: 10 swatches 36 circles, selected = 3pt ring `textPrimary` + checkmark · CTA `collection.create` / `action.saveChanges`.

### 3.6 Share-extension "Save to" flow
Entry: iOS share sheet → Linkiya Share Extension (expo-share-intent or custom extension) hands URL/text to app (`linkiya://share`). Target: **≤ 2 taps to save**.
Layout (full-screen modal, `bg`, compact):
1. Header: close X (start), title `save.title`, empty end.
2. Preview card (surface, `lg` radius, 96h): thumb 80 + title 2 lines + favicon/site. While fetching: skeleton + raw URL in LTR `footnote`. Fetch fail: generic web card with domain + `save.previewFailed` (still saveable).
   - Detected coupon pattern in text (e.g. "קוד", "code:", uppercase 4–15 chars): inline suggestion `save.couponDetected` toggle → switches to coupon fields.
3. `save.chooseCollection` label · chips wrap grid (emoji + name, 40h, collection `tint` bg; selected = `solid` 2pt border + check). Order: last used first, then recent. First chip preselected = last used. Chip `save.newCollection` (dashed) → inline row: emoji button + name input + `action.create`.
4. Collapsed field `save.addNote` → expands multiline.
5. Sticky bottom CTA `save.cta` ("שמירה ב־{emoji} {name}"). 
On save: haptic success → toast `toast.saved` with action `toast.view` → if launched from share extension, auto-dismiss after 1.2s back to source app (`exitApp` / extension `completeRequest`).
Duplicate URL in same collection: toast `save.duplicate` with `toast.view` (no second copy). Not logged in: `save.loginFirst` + button to login, URL preserved.

### 3.7 Search
Purpose: instant find across everything.
1. Search field autofocused on tab enter (44h, cancel text button end side `action.cancel`).
2. Filter row 1 — type chips (same as 3.3). Filter row 2 — collection chips (emoji + name, horizontal scroll), `filter.allCollections` first. Selected filters show count in a `filter.clear` pill.
3. Before typing: `search.recent` (last 8 queries, removable ×) + `search.tip`.
4. Results: local index first (SQLite FTS on title, site, note, coupon code/store, collection name) — results update per keystroke (debounce 120ms), then server merge. Grouped: `search.group.items` (ItemRow with match highlighted in `primarySoft` bg) and `search.group.collections` (compact row). Result count `search.count`.
Empty results: `search.empty.title` ("לא מצאנו את \"{q}\"") · `search.empty.body` · `filter.clear` if filters active.

### 3.8 Coupons
Purpose: grab a code fast at checkout.
1. Large title `coupons.title`, segmented control: `coupons.active` / `coupons.expired`.
2. Sort: expiring soonest first; no-expiry last.
3. CouponCard (full-width, 104h, `surface`, left/right "ticket notch" semicircles cut using bg-colored circles r=10 on both vertical edges at 50%): start: store `headline` + discount `footnote` + collection emoji; end: code pill (dashed, LTR, `code` 17pt) with copy icon. Tap code = copy. Badge top-end:
   - expires ≤ 3 days: `warning` bg soft, `coupon.expiresIn` ("עוד {n} ימים" / `coupon.expiresToday` / `coupon.expiresTomorrow`)
   - expired: `danger` soft, `coupon.expired`, card at 50% opacity, code struck through
   - no date: none
4. Swipe: copy (start side), delete (end side).
Empty: `coupons.empty.title` · `coupons.empty.body` · button `add.coupon`.
Local notification (optional, opt-in in settings): 2 days before expiry `notif.couponExpiring`.

### 3.9 Collection Settings + Share/Invite + Members
Grouped list (iOS inset style, `lg` radius sections):
- Section **פרטים**: emoji + name (tap → edit sheet 3.5), color.
- Section **שיתוף** `settings.sharing`:
  - Row `invite.title` → Invite sheet: big code (6 chars, uppercase, LTR, `code` 28pt, letter-spaced) + `invite.copyCode` · `invite.shareLink` (iOS share sheet with `invite.shareMessage`) · `invite.regenerate` (owner only, confirm) · `invite.permission` toggle "חברים יכולים להוסיף" (default on).
  - Row `members.title` ({n}) → Members list: avatar 40 + name/email + role badge (`role.owner` / `role.member`); owner can swipe-remove (`members.remove`); members see `members.leave` at bottom.
- Section **תצוגה**: default view (list/grid), `settings.pinCollection` toggle.
- Section danger: `collection.delete` (owner) / `collection.leave` (member). Native confirm alert using `collection.delete.confirm.*` / `collection.leave.confirm.*` (body includes item count).

### 3.10 Join by code
Entry: deep link (auto-filled) or Profile → `join.title`. Screen: title `join.title`, subtitle `join.subtitle`, 6-char input (LTR, uppercase, `autoCapitalize="characters"`), CTA `join.cta`. On valid code: preview card of collection (emoji tile, name, owner name, item count) + `join.confirm`. Errors: `join.invalid`, `join.already` (→ open collection). Success: toast `join.success` → Collection detail.

### 3.11 WhatsApp Import
Entry: user exports chat in WhatsApp ("ייצוא צ'אט" → "ללא מדיה") → share sheet → Linkiya; or Add sheet → `add.import` → explainer + `import.pickFile` (DocumentPicker `.zip`, `.txt`).
Steps (modal stack, progress dots top):
1. **Explainer** (only if opened from app): 3 numbered steps with mini illustrations: `import.step1`, `import.step2`, `import.step3`. CTA `import.pickFile`.
2. **Analyzing**: skeleton + `import.analyzing`. Parse locally (unzip with `react-native-zip-archive`/jszip, read `_chat.txt`, regex URLs, dedupe, keep message date + surrounding text as note).
3. **Preview**: big number `import.found` ("מצאנו {n} קישורים"), breakdown chips with counts per type (IG/FB/TikTok/YT/Web), toggle `import.skipDuplicates` (on), `import.includeText` (attach message text as note, on). Expandable list of first 20 found links (domain + date) with checkboxes.
   Zero found: `import.none.title` · `import.none.body`.
4. **Name**: emoji + name prefilled from chat name (WhatsApp file name "WhatsApp Chat with X" → X) + auto emoji/color · option `import.intoExisting` (choose existing collection instead). CTA `import.cta` ("ייבוא {n} קישורים").
5. **Progress**: progress ring (primary) with `import.progress` ("{done} מתוך {n}"), linear list of last processed favicons sliding in. Can background: `import.background` ("אפשר לסגור, נמשיך ברקע"). Previews fetched lazily after insert (items appear immediately with domain-only cards).
6. **Done**: confetti-light (12 colored dots burst, see §5) · `import.done.title` · `import.done.body` · CTA `import.done.cta` (open collection). Partial failures: `import.partial`.

### 3.12 Profile / Settings
Modal from avatar. Grouped list:
- Header: avatar 72 (tap to set initial color / photo), name (editable, `profile.name.placeholder`), email (LTR, secondary).
- **כללי**: `settings.appearance` (מערכת / בהיר / כהה), `settings.openLinksIn` (באפליקציה המקורית / בדפדפן בתוך לינקייה), `settings.couponReminders` toggle, `settings.haptics` toggle.
- **פעולות**: `join.title`, `add.import`, `settings.howShare`.
- **עזרה**: `settings.feedback` (mailto), `settings.rate`, `settings.privacy`, `settings.terms`.
- `settings.logout` (confirm) · `settings.deleteAccount` (danger, two-step confirm; App Store requirement).
- Footer `footnote`: `settings.version`.

---

## 4. Copy strings (key → Hebrew)

Interpolation: `{x}`. Plurals: use `Intl.PluralRules('he')` keys `_one`/`_two`/`_other`. Gender: avoid 2nd-person gendered verbs; use infinitive / plural / noun phrases.

```
app.name = לינקייה

# Onboarding / auth
onb.title = כל הקישורים שלך, במקום אחד
onb.subtitle = מתכונים, קניות, קופונים ורעיונות — בלי לחפש בעשר קבוצות וואטסאפ
onb.cta = בואו נתחיל
onb.terms = בהמשך, מאשרים את {terms} ואת {privacy}
onb.terms.link = תנאי השימוש
onb.privacy.link = מדיניות הפרטיות
auth.email.title = מה המייל שלך?
auth.email.subtitle = נשלח אליו קוד כניסה. בלי סיסמאות.
auth.email.placeholder = name@example.com
auth.email.cta = שליחת קוד
auth.email.invalid = נראה שחסר משהו בכתובת המייל
auth.code.title = הקוד בדרך
auth.code.subtitle = שלחנו קוד בן 6 ספרות אל {email}
auth.code.resend = שליחה מחדש
auth.code.resendIn = אפשר לשלוח שוב בעוד {s} שניות
auth.code.changeEmail = שינוי כתובת מייל
auth.code.error = הקוד לא נכון, כדאי לנסות שוב
auth.code.expired = הקוד פג תוקף. שלחנו חדש
auth.code.tooMany = יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות

# Tabs
tab.home = בית
tab.search = חיפוש
tab.coupons = קופונים
tab.add = הוספה

# Home
home.title = שלום, {name}
home.titleNoName = שלום 👋
home.pinned = מועדפים
home.collections = האוספים שלי
home.sort = מיון
sort.recent = עודכנו לאחרונה
sort.az = לפי א״ב
sort.manual = הסדר שלי
home.itemsCount_one = שמירה אחת
home.itemsCount_two = 2 שמירות
home.itemsCount_other = {count} שמירות
home.newCollection = אוסף חדש
home.recent = נשמרו לאחרונה
home.empty.title = מתחילים לסדר
home.empty.body = אפשר לבחור אוסף ראשון, או לייבא קבוצת וואטסאפ קיימת
home.empty.import = ייבוא מוואטסאפ
home.empty.howShare = איך שומרים מאינסטגרם?

# Context menu
menu.pin = הצמדה למועדפים
menu.unpin = הסרה ממועדפים
menu.edit = עריכה
menu.share = שיתוף
menu.move = העברה לאוסף אחר
menu.delete = מחיקה

# Collection
collection.meta = {count} שמירות
collection.metaShared = {count} שמירות · {members} משתתפים
collection.empty.title = האוסף עדיין ריק
collection.empty.body = שומרים לכאן ישר מאינסטגרם, טיקטוק או כל אתר — דרך כפתור השיתוף
collection.empty.paste = הדבקת קישור
collection.empty.howShare = איך זה עובד?
collection.filterEmpty = אין כאן שמירות מהסוג הזה
collection.name.placeholder = שם האוסף, למשל: מתכונים
collection.create = יצירת אוסף
collection.delete = מחיקת האוסף
collection.leave = יציאה מהאוסף
collection.delete.confirm.title = למחוק את "{name}"?
collection.delete.confirm.body = {count} שמירות יימחקו גם אצל כל המשתתפים. אי אפשר לבטל.
collection.leave.confirm.title = לצאת מ"{name}"?
collection.leave.confirm.body = האוסף יישאר אצל שאר המשתתפים
collection.emoji = אימוג׳י
collection.color = צבע
emoji.more = עוד

# Types / filters
filter.all = הכול
filter.allCollections = כל האוספים
filter.clear = ניקוי סינון
type.instagram = אינסטגרם
type.facebook = פייסבוק
type.tiktok = טיקטוק
type.youtube = יוטיוב
type.web = אתרים
type.coupon = קופונים
type.note = פתקים
view.list = רשימה
view.grid = רשת

# Item
item.open = פתיחה
item.share = שיתוף
item.copyLink = העתקת קישור
item.pin = הצמדה
item.unpin = ביטול הצמדה
item.move = העברה
item.note.placeholder = הוספת הערה… (למשל: לנסות בשבת)
item.savedIn = נשמר ב־{emoji} {name}
item.savedAt = נשמר {date}
item.savedBy = על ידי {name}
item.delete = מחיקה
item.delete.confirm.title = למחוק את השמירה?
item.delete.confirm.body = היא תימחק מהאוסף לכל המשתתפים
item.coupon.copy = העתקה
item.title.placeholder = כותרת

# Add
add.title = מה שומרים?
add.link = הדבקת קישור
add.coupon = קופון חדש
add.note = פתק חדש
add.collection = אוסף חדש
add.import = ייבוא מוואטסאפ
add.clipboard.title = יש קישור שהועתק
add.clipboard.cta = לשמור אותו
add.link.placeholder = https://
add.link.pasteBtn = הדבקה
add.link.invalid = זה לא נראה כמו קישור
coupon.store = חנות
coupon.store.placeholder = למשל: זארה, שופרסל
coupon.code = קוד קופון
coupon.discount = ההטבה
coupon.discount.placeholder = למשל: 20% הנחה
coupon.expiry = בתוקף עד
coupon.expiry.none = בלי תאריך
coupon.link = קישור לאתר (לא חובה)
note.placeholder = מה רוצים לזכור?

# Save-to flow
save.title = שמירה ללינקייה
save.chooseCollection = לאיזה אוסף?
save.newCollection = אוסף חדש
save.addNote = הוספת הערה
save.cta = שמירה ב־{emoji} {name}
save.ctaNoCollection = בחירת אוסף
save.previewFailed = לא הצלחנו לטעון תצוגה מקדימה, אבל אפשר לשמור
save.couponDetected = נראה כמו קופון — לשמור כקופון?
save.duplicate = הקישור הזה כבר שמור באוסף
save.loginFirst = רגע לפני ששומרים — צריך להתחבר
save.error = השמירה לא הצליחה. ננסה שוב ברגע שיהיה חיבור

# Search
search.placeholder = חיפוש בכל השמירות
search.recent = חיפושים אחרונים
search.tip = אפשר לחפש לפי מילה, אתר, חנות או קוד קופון
search.group.items = שמירות
search.group.collections = אוספים
search.count_one = תוצאה אחת
search.count_other = {count} תוצאות
search.empty.title = לא מצאנו את "{q}"
search.empty.body = כדאי לנסות מילה אחרת או לנקות את הסינון
search.clearRecent = ניקוי

# Coupons
coupons.title = הקופונים שלי
coupons.active = בתוקף
coupons.expired = פג תוקף
coupon.expiresIn = עוד {n} ימים
coupon.expiresToday = נגמר היום
coupon.expiresTomorrow = נגמר מחר
coupon.validUntil = עד {date}
coupon.expired = פג תוקף
coupons.empty.title = אין עדיין קופונים
coupons.empty.body = שומרים כאן קודי הנחה, ומעתיקים בלחיצה כשמגיעים לקופה
notif.couponExpiring = הקופון של {store} נגמר בעוד יומיים ⏳

# Sharing / invite / members
settings.sharing = שיתוף
invite.title = הזמנה לאוסף
invite.subtitle = מי שיש לו את הקוד יוכל לראות ולהוסיף שמירות
invite.copyCode = העתקת הקוד
invite.shareLink = שליחת הזמנה
invite.shareMessage = הצטרפות לאוסף "{name}" בלינקייה 👇 {link} (קוד: {code})
invite.regenerate = יצירת קוד חדש
invite.regenerate.confirm = הקוד הישן יפסיק לעבוד. להמשיך?
invite.permission = משתתפים יכולים להוסיף שמירות
members.title = משתתפים
members.count = {n} משתתפים
role.owner = יוצר/ת האוסף
role.member = משתתף/ת
members.remove = הסרה
members.remove.confirm = להסיר את {name} מהאוסף?
members.leave = יציאה מהאוסף
members.you = (את/ה)
share.item.message = {title} — נשמר בלינקייה {url}

# Join
join.title = הצטרפות לאוסף
join.subtitle = מקלידים את הקוד שקיבלתם
join.placeholder = ABC123
join.cta = המשך
join.confirm = הצטרפות
join.preview = {owner} מזמין/ה אותך ל"{name}" · {count} שמירות
join.invalid = הקוד לא תקין או שכבר לא בתוקף
join.already = כבר משתתפים באוסף הזה
join.success = הצטרפת ל"{name}" 🎉

# WhatsApp import
import.title = ייבוא מוואטסאפ
import.step1 = פותחים בוואטסאפ את הקבוצה שבה שמרתם קישורים
import.step2 = לוחצים על שם הקבוצה ← "ייצוא צ׳אט" ← "ללא מדיה"
import.step3 = בוחרים בלינקייה מתוך רשימת השיתוף
import.pickFile = בחירת קובץ
import.analyzing = מחפשים קישורים בצ׳אט…
import.found_one = מצאנו קישור אחד
import.found_other = מצאנו {n} קישורים
import.skipDuplicates = דילוג על קישורים כפולים
import.includeText = לצרף את טקסט ההודעה כהערה
import.showList = הצגת הקישורים
import.none.title = לא מצאנו קישורים בקובץ
import.none.body = כדאי לוודא שזה קובץ ייצוא צ׳אט מוואטסאפ (‎.txt או ‎.zip)
import.nameTitle = איך לקרוא לאוסף?
import.intoExisting = ייבוא לאוסף קיים
import.cta = ייבוא {n} קישורים
import.progress = {done} מתוך {n}
import.background = אפשר לסגור, נמשיך ברקע
import.done.title = הכול עבר 🎉
import.done.body = {n} קישורים מחכים לך ב"{name}"
import.done.cta = לאוסף
import.partial = {failed} קישורים לא נשמרו. אפשר לנסות שוב
import.error = לא הצלחנו לקרוא את הקובץ

# Profile / settings
profile.title = הפרופיל שלי
profile.name.placeholder = איך לקרוא לך?
settings.general = כללי
settings.appearance = מראה
settings.appearance.system = לפי המכשיר
settings.appearance.light = בהיר
settings.appearance.dark = כהה
settings.openLinksIn = פתיחת קישורים
settings.openLinksIn.native = באפליקציה המקורית
settings.openLinksIn.inApp = בתוך לינקייה
settings.couponReminders = תזכורת לפני שקופון נגמר
settings.haptics = רטט קל בפעולות
settings.actions = פעולות
settings.howShare = איך שומרים מאפליקציות אחרות
settings.help = עזרה
settings.feedback = שליחת משוב
settings.rate = דירוג באפסטור
settings.privacy = מדיניות פרטיות
settings.terms = תנאי שימוש
settings.logout = התנתקות
settings.logout.confirm = להתנתק מלינקייה?
settings.deleteAccount = מחיקת החשבון
settings.deleteAccount.confirm.title = למחוק את החשבון?
settings.deleteAccount.confirm.body = כל האוספים והשמירות שלך יימחקו לצמיתות
settings.version = גרסה {v}

# How-to-share explainer
howShare.title = שומרים בשתי לחיצות
howShare.step1 = באינסטגרם, טיקטוק או כל אפליקציה — לוחצים על "שיתוף"
howShare.step2 = בוחרים בלינקייה (אם לא מופיעה: "עוד" ← מוסיפים אותה)
howShare.step3 = בוחרים אוסף, וזהו

# Toasts
toast.saved = נשמר ב־{emoji} {name}
toast.view = הצגה
toast.copied = הועתק ✓
toast.codeCopied = הקוד הועתק ✓
toast.linkCopied = הקישור הועתק ✓
toast.deleted = נמחק
toast.undo = ביטול
toast.moved = הועבר ל־{name}
toast.pinned = נוסף למועדפים
toast.unpinned = הוסר מהמועדפים
toast.collectionCreated = האוסף "{name}" מוכן

# Generic
action.save = שמירה
action.saveChanges = שמירת שינויים
action.create = יצירה
action.cancel = ביטול
action.done = סיום
action.close = סגירה
action.retry = לנסות שוב
action.delete = מחיקה
action.continue = המשך
offline.banner = אין חיבור לאינטרנט — מה ששומרים עכשיו יסתנכרן אחר כך
error.generic.title = משהו השתבש
error.generic.body = זה לא אצלך. כדאי לנסות שוב בעוד רגע
date.today = היום
date.yesterday = אתמול
```

Relative dates: use `Intl.RelativeTimeFormat('he', {numeric:'auto'})` for < 7 days, else `d בMMMM` (e.g. "12 במרץ").

---

## 5. Micro-interactions

**Haptics (`expo-haptics`), respect `settings.haptics`:**
| Moment | Haptic |
|---|---|
| Item saved / import done / join success | `notificationAsync(Success)` |
| Copy code / copy link | `impactAsync(Light)` |
| Chip select, filter toggle, segmented change | `selectionAsync()` |
| Long-press menu opens, drag reorder pick-up | `impactAsync(Medium)` |
| Swipe crosses action threshold | `impactAsync(Light)` (once per crossing) |
| Wrong OTP, destructive confirm | `notificationAsync(Error)` / `Warning` |
| Pin toggle | `impactAsync(Soft)` |

**Animations (Reanimated 3; durations honor Reduce Motion → crossfade only):**
- Press: all cards/tiles scale to 0.97, spring `{damping 15, stiffness 300}`.
- Sheet: spring in `{damping 20, stiffness 200}`; backdrop fade 200ms.
- Save CTA → on success: button morphs to ✓ (width shrink to 56, 250ms) then modal dismisses.
- New item insert in list: `FadeInDown.springify()` + layout transition for siblings.
- Pin: 📌 icon pops scale 0→1.2→1 (300ms); item animates to top via `LinearTransition`.
- Copy code: code pill flashes `success` soft bg 400ms, icon swaps copy→checkmark for 1.5s.
- OTP error: horizontal shake translateX [0, -8, 8, -6, 6, 0] 300ms (direction-agnostic).
- Collection tile open: shared-element-style — tile scales/expands into hero (Reanimated `sharedTransitionTag` on emoji circle).
- Import done: 12 dots (palette `solid` colors), radial burst 600ms, fade out.
- Skeleton shimmer: opacity loop 0.5↔1, 1200ms.
- Header collapse on scroll: large title fades & translates into nav title between offset 0–60.

**Toasts:** custom top-anchored (below status bar/Dynamic Island, 8pt), `surface` + `raised` shadow, `full` radius pill, max width 343, icon start + text + optional action button end (`primary` text). Auto-dismiss 2.5s (5s if has Undo). Swipe up to dismiss. One at a time (new replaces old). VoiceOver: `AccessibilityInfo.announceForAccessibility`.

**Swipe actions (`react-native-gesture-handler` Swipeable), RTL-aware:**
- ItemRow **drag toward the end (finger moves right→left, reveals action on the right/start side)** → `item.pin` (pin bg).
- ItemRow **drag toward the start (finger moves left→right, reveals actions on the left/end side)** → `item.move` (sky) + `action.delete` (danger). Full swipe = delete with undo toast.
- CouponCard: start → copy code (success); end → delete.
- Members row (owner): end → remove.
- Implementation: use `renderLeftActions`/`renderRightActions` swapped when `I18nManager.isRTL` (Swipeable is physical, not logical).

**Other:**
- Long-press collection tile on Home → reorder mode (`sort.manual`), tiles wiggle ±1.5°.
- Pull-to-refresh tint `primary`.
- Clipboard banner slides down 250ms, auto-hides after 8s.

---

## 6. RTL pitfalls checklist (React Native / Expo)

- [ ] Force RTL at app start: `I18nManager.allowRTL(true); I18nManager.forceRTL(true);` + `expo-localization` and in `app.json` `"extra": {"supportsRTL": true}` / `ios.infoPlist.CFBundleDevelopmentRegion: "he"`, `CFBundleLocalizations: ["he"]`. First launch needs a reload (`Updates.reloadAsync()`) for forceRTL to take effect — do it before any UI renders. The share extension is a separate process: set RTL there too.
- [ ] Use logical styles only: `marginStart/End`, `paddingStart/End`, `start/end`, `borderStartWidth`, `borderTopStartRadius`. Lint-ban `marginLeft/Right`, `left/right`, `paddingLeft/Right`.
- [ ] `textAlign: 'left'` is auto-flipped under RTL in RN — use `'auto'` or omit; never hardcode `'right'` (it'll flip to left).
- [ ] **Chevrons/arrows:** back chevron must point **right** (`chevron.forward` semantics). Use SF Symbols `chevron.backward`/`chevron.forward` (auto-mirror) rather than `chevron.left/right`; for custom SVG icons apply `transform: [{scaleX: I18nManager.isRTL ? -1 : 1}]`. Disclosure chevrons on list rows point **left**.
- [ ] Do NOT mirror: brand logos (IG/FB/TikTok/YT), favicons, emojis, checkmark, play ▶, clock, media controls, the app icon, numbers, the share icon (`square.and.arrow.up`), search magnifier (iOS convention: keep).
- [ ] Mirror: back/forward, "send", undo/redo arrows, progress direction (progress bars fill right→left), list bullets, swipe affordances.
- [ ] **Mixed LTR inside RTL text:** wrap URLs, emails, coupon codes, invite codes in Unicode isolates `⁦…⁩` (LRI…PDI) when interpolated into Hebrew strings; standalone LTR blocks: `writingDirection: 'ltr'` and, because RN flips `left`/`right` under RTL, use `textAlign: I18nManager.isRTL ? 'right' : 'left'` to land visually left (wrap in a `ltrText` style helper). Test with a code like `SALE-20` and URL `https://www.instagram.com/p/xyz/`.
- [ ] Inputs for email / URL / code / OTP: `textAlign` visually left, `writingDirection: 'ltr'`, `keyboardType` set; placeholder too. Search input and names: natural (start) alignment.
- [ ] Trailing punctuation flips with LTR ends: "הקוד הוא SALE20." — the period jumps. Put punctuation inside the isolate or rephrase so the LTR token isn't last.
- [ ] Percent & currency: "20% הנחה" renders fine; "₪120" — prefer "120 ₪" per Israeli convention. Use `Intl.NumberFormat('he-IL')`.
- [ ] Numbers stay LTR; badges with counts ("+3") — put "+" via isolate or render as `{n}+` visually consistent. Test "+12" avatar overflow.
- [ ] Number alignment in lists/coupons: use `fontVariant: ['tabular-nums']` for countdowns, progress "{done} מתוך {n}", OTP boxes.
- [ ] OTP boxes and invite code boxes: wrap row in `flexDirection: 'row'` + `direction: 'ltr'` so digit 1 is on the left.
- [ ] Horizontal `FlatList`/`ScrollView` (chips, pinned row): in RTL iOS, initial offset may start at the wrong end — verify; if needed `inverted` is NOT the fix; use `contentContainerStyle={{flexDirection:'row'}}` and test `scrollToIndex`.
- [ ] `Swipeable`, `PanGesture`, and `translateX` animations are physical — multiply X by `isRTL ? -1 : 1`.
- [ ] Bottom-sheet / navigation gestures: React Navigation native-stack handles RTL back-swipe (swipe from right edge) — verify with `forceRTL`; JS stack needs `gestureDirection: 'horizontal-inverted'`.
- [ ] Date picker: `locale="he-IL"`; week starts Sunday. Date format `d.M.yyyy` in compact spots.
- [ ] Link-preview titles may be English/Arabic/mixed — render with `textAlign: 'auto'`-equivalent: detect first strong char; if LTR, set `writingDirection: 'ltr'` on that Text so ellipsis lands at the correct end.
- [ ] `numberOfLines` ellipsis on mixed text: verify "…" appears at the logical end.
- [ ] Hebrew geresh/gershayim: use `׳` (U+05F3) and `״` (U+05F4), not `'`/`"` (copy above already does in "צ׳אט", "א״ב").
- [ ] Share sheet messages (`Share.share`) — prepend `‏` (RLM) so WhatsApp renders the message RTL when it starts with an emoji or URL.
- [ ] Snapshot-test every screen at 375pt in both RTL Light and Dark, with Dynamic Type XL.
