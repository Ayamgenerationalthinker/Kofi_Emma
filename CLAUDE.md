# CLAUDE.md

Guidance for Claude Code (or any future contributor) working in this repository.

## What this is

**Abele Drums Coach** — a client-side-first PWA drum practice coach for Ghanaian
gospel drumming. No custom backend server, ever — the app is a Vite + React PWA. Persistence is
LocalStorage by default (fully offline-capable, zero configuration), with an **optional** managed
Backend-as-a-Service layer (Supabase: Auth + Postgres) for user accounts and cross-device sync —
see "Cloud sync architecture" below. See `README.md` for setup/run commands and
`docs/ARCHITECTURE.md` / `docs/DATA_MODEL.md` for the system design.

## Cloud sync architecture (Supabase, optional) — permanent requirement

This is a **permanent architecture decision, not a one-off feature**: if you add more
account-related data to this app in the future, it goes through this same pattern. Do not
introduce a custom Express/Node backend, a custom auth server, or custom password storage — ever.
Full setup instructions: `docs/SUPABASE_SETUP.md`. Schema: `supabase/schema.sql`.

- **The app must always work fully in guest mode with zero Supabase configuration.** Every
  Supabase-touching function (`src/services/authService.ts`, `src/services/syncService.ts`)
  checks `isSupabaseConfigured` (`src/lib/supabase/client.ts`) and degrades to either a no-op or a
  clear `AppError("CLOUD_SYNC_UNAVAILABLE", ...)` — never a crash — when it's false. As of the
  session this was built in, **no Supabase project exists and no env vars are set anywhere** — do
  not claim cloud sync is "configured" without verifying `VITE_SUPABASE_URL` /
  `VITE_SUPABASE_ANON_KEY` are actually present.
- **The UI never calls the Supabase client directly.** It goes through `authService.ts` (sign
  up/in/out, password reset, session state) or `syncService.ts` (push/pull/merge). Keep it that
  way — it's what makes the guest-mode fallback and the merge rules enforceable in one place.
- **Hybrid data split**: LocalStorage keeps everything it already kept (temporary/offline state,
  metronome/UI preferences, cached content, the in-progress session, offline video state).
  Supabase mirrors the account-durable subset — `profiles`, `exercise_progress`,
  `practice_sessions` (append-only, one row per attempt), `video_progress`, `user_achievements` —
  see `src/lib/storage/types.ts` for the LocalStorage shapes these map to 1:1.
- **Row Level Security is mandatory on every table** (`auth.uid() = user_id`), and only the public
  anon key is ever shipped to the client — never a service-role key, never a custom token table.
- **Guest-to-account migration has no separate code path.** `syncService.syncNow()` pulls cloud
  state, merges it with LocalStorage via the documented rules in
  `src/services/syncMergeRules.ts` (completed exercises never un-complete; clean/best-accuracy/
  attempts take the max of both sides; attempts are append-only and de-duplicated by
  `clientAttemptId`; video `watched` is OR'd/sticky; `favorite`/notes follow the latest
  `updatedAt`), writes the merge back to both sides, and is called on every sign-in — including a
  guest's very first sign-up, which is exactly what "migration" means here.
- **Sync-on-sign-in is centralized in `AuthContext.tsx`**, not scattered per auth method. It calls
  `syncService.syncNow()` once per session (guarded by a `syncedUserIdRef`, reset on `SIGNED_OUT`)
  whenever `onAuthStateChange` fires `SIGNED_IN`, and also once on initial mount if a session is
  already restored — the latter has no interactive form to call `syncNow()` from directly, unlike
  the email sign-up/sign-in path in `AccountSheet.tsx`, which still calls it explicitly too (for
  immediate "Syncing..." UI feedback; the duplicate call this can cause is harmless since merges
  are idempotent).
- **Email/password is the only auth method.** Google OAuth was implemented and then explicitly
  removed by the user (2026-09-11) — do not re-add a "Continue with Google" button or
  `signInWithGoogle()` unless asked again.
- **Supabase project**: `https://wqwfyqgrhyrjdjzigiop.supabase.co`, schema applied, `.env.local`
  configured with a real publishable/anon key as of the 2026-09-11 session — `isSupabaseConfigured`
  is `true` in this checkout. `.env.local` is git-ignored, so a fresh clone will have cloud sync
  disabled until it's recreated (see `docs/SUPABASE_SETUP.md`).

## Visual identity & assets

The product identity is **Abele Drums Coach**, standalone — "Abele" is a nickname tied to the real
drummer Kofi Emma, but the app is not named after him (see the video-provenance section below for
where Kofi Emma content legitimately still belongs).

- **Palette** — the exact named colors from the 2026-09-11 visual-direction spec live in
  `tailwind.config.js` under the existing `charcoal`/`gold`/`parchment` scale (kept as-is rather
  than renamed, since ~28 files already reference those keys) plus three new standalone tokens:
  `sand` (#A9A398, muted sand), `success` (#6FAF7B, muted green), `danger` (#C96B63, muted red).
  Mapping: `charcoal-950`=Obsidian #0B0D0F, `charcoal-900`=Charcoal #14171A, `charcoal-800`=Dark
  Slate #1B1F23, `gold-500`=Abele Gold #D9A441, `gold-400`=Amber Highlight #F2C45C,
  `parchment`=Warm Ivory #F5F1E8. `charcoal-700`/`charcoal-600` and `gold-600` are utility shades
  not named in the spec, kept as reasonable intermediate steps. `success`/`danger` are not yet used
  anywhere in the UI — they exist so future skill/progress work doesn't invent ad-hoc greens/reds.
- **"Stage night" redesign (2026-12-05)** — the user picked this direction over "Afro-modern" and
  "Clean light". The charcoal scale was warmed (950 `#0B0907` stage black, 900 `#16110D`, 800
  `#211912`), an `ember` accent (`#E0612B`) was added next to gold, and `src/index.css` gained the
  shared building blocks: `.panel` (quiet raised surface, no hard outline), `.panel-raised`,
  `.stage-hero` (the ONE gold→ember spotlight card per screen) with `.drumhead-rings`,
  `.btn-stage`, `.btn-quiet`, `.chip`, plus a fixed amber stage-light glow on `body`. Old
  `border-charcoal-*` hairlines are globally softened and `.bg-gold-500` renders the footlight
  gradient. Fonts are bundled via `@fontsource` (Inter Variable for body, Bricolage Grotesque for
  `h1`/`h2`/`.font-display`, condensed to 88%) so they work offline — no Google Fonts link. Prefer
  sentence-case headings over tracked ALL-CAPS labels in new UI.
- **Theme system + "Clean light" (2026-12-05, supersedes Stage night)** — the user later found
  Stage night not professional enough and chose "Clean light" from real screenshots of three
  options. All colours now come from CSS variables in `src/theme.css` (`:root` = Clean light
  default; `[data-theme="graphite"]` = the Dark option; `navy` and `stage` kept as alternates);
  `tailwind.config.js` maps every palette key to `rgb(var(--c-…) / <alpha-value>)`. Key names are
  historic but semantic: `charcoal` = surfaces, `parchment` = ink, `gold` = accent (300/400 accent
  text), plus status tokens `success`/`warning`/`danger`/`info`. Never hard-code hex or Tailwind
  amber/red/blue shades in components (they break in light mode); for chart libraries use
  `lib/themeColor.ts`. Settings → Appearance: Light / Dark / Match phone (schema v6 moved the old,
  never-chosen `"system"` to `"light"`).
- **Real drum photos + no "AI look" (2026-12-05)** — the user asked for real drum photography
  instead of icons/illustrations, and nothing that looks AI-made. Photos live in `public/photos/`
  (WebP, ~440 KB total, precached for offline) and are described in `src/data/photos.ts` with
  photographer credits (shown in Settings → Photo credits). All are from Pexels: free for apps,
  attribution optional, BUT never usable as a logo/trademark and must not imply endorsement — so
  only photos with no readable drum/cymbal brand logos and no identifiable people. Use
  `components/media/PhotoHeader.tsx` for page headers. Avoid: Sparkles/Zap icons, icon-in-a-box
  tiles, ALL-CAPS "eyebrow" labels above titles, numbered section labels that aren't a sequence,
  decorative rings/glows, and buzzword copy.
- **App icon / logo** — `public/icons/icon.svg` (= `public/favicon.svg`): a flat side-on snare
  drum with a stick, original artwork (2026-12-05, replacing the earlier glowing crossed-sticks
  icon). Same drawing as `components/media/BrandMark.tsx`; PNGs (`icon-192/512`, maskable,
  `apple-touch-icon`) are rendered from it. The logo must stay original art — see photo licence.
  The page title no longer starts with "Kofi Emma" (avoid implying his endorsement).
- **Wordmark lockup** — `public/brand/wordmark-lockup.svg`: a horizontal icon + "ABELE / DRUMS
  COACH" wordmark, also user-supplied. Copied into the project but **not yet wired into any UI** —
  it's available for a future header/splash/marketing surface, not forced in everywhere per the
  spec's "do not blindly use both everywhere" instruction.

## Data provenance — Kofi Emma video library

`src/data/kofiEmmaVideos.ts` contains the Shed Session video library. Its content has two
distinct provenance batches; read the file's own header comment before adding more videos.

- **`Cd25CPj4Ii4`** — supplied directly in this project's original build spec, title given
  verbatim in that spec text.
- **The 11 IDs below** — supplied by the user on 2026-09-11 as `youtu.be` URLs (one URL,
  `KjCoXS_jSEc`, was supplied twice in the user's list and was added only once). Their YouTube
  ids were extracted directly from the user-supplied URLs — not invented or guessed. Their
  titles were retrieved by fetching each video's live YouTube page during that session (a real
  network fetch via WebFetch, not a guess), and every one of the 11 titles independently
  contains "Kofi Emma" or "KofiEmmaDrummer" in its own text, corroborating the user's claim that
  these are from the same channel. YouTube's fetched page did not expose a separately-labeled
  channel/uploader field, so this is **not** a claim of official API-level channel verification
  — see each entry's `titleSource: "fetched"` field for that honesty trail.

  ```
  Rt_wN-mKM_0   _spxwVq1AJ0   oC1GF0NH0mo   sE7YY710hHg   DnyHzTzXLX8
  RmT5TXTnuEA   EFCX6hNj7UQ   peiA9nYmCYg   TwGpS2dc3Is   JRF-CasFL8Y
  KjCoXS_jSEc
  ```

Total library size as of this update: **12 unique videos**. To add more, append a new
`KofiEmmaVideo` object to `KOFI_EMMA_VIDEOS` in that file — no other UI changes are required
(`VideoCard`/`VideoEmbed`/the Shed page all read from that array), and add the new id(s) to the
`titleSource` / provenance discipline above so future readers can tell fetched-but-unconfirmed
titles apart from spec-provided ones.

## Rudiment method (2026-12-05)

Each of the 40 rudiments has a teacher-style method — Learn it → Accents and dynamics → Inversions
→ New rhythms → Around the kit → Grooves → Fills — **generated** from the rudiment's own sticking
by `src/data/rudimentMethod.ts` (standard development techniques, not transcriptions; covered by
property tests across all 40). Played on the synthesized kit by `src/audio/KitPatternPlayer.ts`;
progress lives in `LocalDbShape.rudimentMethod` (schema v5, `rudimentMethodService.ts`), local
only for now (not in the Supabase mirror).

- **Grace notes are ornaments, not notes.** In `src/data/rudiments.ts` a flam/drag grace is its own
  stroke entry; always run strokes through `toNotes()` before timing anything, or flams play a
  whole subdivision apart. `RudimentAudioEngine` does this.
- **Free practice is not a curriculum attempt.** The rudiment pages log through `freePracticeService.logFreePractice()` (a COMPLETED session with
  `dailyLessonId: null`): minutes and streak only, never an invented accuracy, never exercise
  progress. The planner only treats sessions with a `dailyLessonId` as "today's lesson". (They
  previously called `recordAttempt` with a non-existent exercise id and silently failed.)

## Product scope — trimmed 2026-12-05

The user asked for only what a professional teacher would use to take them from beginner to pro.
Kept: Lessons (11-stage path), daily Practice, Rudiments + method, Timing Coach, Progress,
Metronome, Study (Library articles + Kofi Emma video study at `/videos`), Settings (Calendar and
Achievements reachable from there). **Removed** (old URLs redirect): Shed Labs, Tempo Builder, Fill
Trainer, Transition Trainer, Live Church Simulator, Call & Response, Double Bass School (covered by
curriculum stage 10) and Shed Tracks / stem mixer (placeholders only). Don't re-add standalone
trainer pages; extend the curriculum or the rudiment method instead.

## Persistence discipline

Per-user state (watched/favorite/notes for a video, curriculum progress, practice history,
settings) lives in `src/lib/storage/` (LocalStorage), never in the static `src/data/*` files.
The static data files are bundled at build time and are identical for every install — do not add
per-user fields to them.

## Curriculum naming

The curriculum is modeled as 11 stages (`src/data/curriculum.ts`, `CurriculumPhase.id` values
`phase-0`..`phase-10`, 58 exercises in total) and is displayed throughout the UI as **Level
0–10** (`CurriculumPhase.number` is 0-indexed). Do not assume `phase.number === 1` means "the
first phase" anywhere in `curriculumService.ts` — the first level is `number === 0`. If you change
the number of stages or exercises, update README.md, docs/ and package.json's description too.

## Deferred from the 2026-09-11 platform-upgrade spec

A 62-section spec ("full product architecture, UX, Supabase, practice engine, learning engine,
calendar, notifications, loops & stems") was applied partially, by explicit user agreement, not
exhaustively — attempting all of it in one pass was rejected as an "uncontrolled rewrite" per the
spec's own Section 58. Implemented this pass: brand/palette/icon assets (see "Visual identity &
assets" above), centralized sync-on-sign-in (see "Cloud sync architecture" above; Google OAuth was
also added then explicitly removed the same day — see "Email/password is the only auth method"
above). **Explicitly deferred, with a scope decision already made for each so it isn't re-litigated
accidentally:**

- **Shed Tracks / loop player / stem mixer** (spec sections 26-29) — placeholder pages existed and
  were removed in the 2026-12-05 trim. If ever built for real, it
  must be a **user-upload model**: users upload their own loop/stem audio files (there is
  no curated or licensed audio library, and none should be fabricated or invented). This changes
  the architecture from "static bundled track library" to "per-user uploaded content," which likely
  needs Supabase Storage (not just Postgres rows) plus a new `track_progress`-style table keyed to
  user-uploaded file references — none of this exists yet.
- **Adaptive learning / skill-progress engine** (spec sections 13, 21-23, 43's skill bars,
  `skill_progress`/`user_achievements` tables) — not built. There is currently zero local tracking
  of skills (timing/independence/groove/etc.) or achievements anywhere in the app (`user_achievements`
  exists as an unused table in `supabase/schema.sql` from an earlier session). Building this requires
  a real scoring engine mapping exercises/attempts to skill categories and achievement-unlock rules
  — genuine new product logic, not plumbing, so it wasn't improvised here.
- **`practice_schedule` table / calendar-notification polish** (spec sections 16-18) — the existing
  `calendarService.ts` (ICS export) and `notifications.ts` (browser Notification API) already cover
  the core of this from an earlier session; the spec's richer scheduling UX (day-of-week picker,
  contextual per-level reminder copy, "Add to Calendar" as a first-class flow) was not built this
  pass.
- **Infinite theory/learning content generation** (spec sections 19-20, 47-50) — not built; the
  existing static `src/data/curriculum.ts` and `src/data/handbook/` remain the only content source.
  Any future AI-assisted generation must follow the spec's validation discipline (structured
  concept → prerequisite → exercise chain, reject anything unverified) rather than freeform output.
- **Performance/accessibility audit passes** (spec sections 36-39) — not done this pass beyond what
  already existed (lazy YouTube embeds already implemented for the Shed video library).

If asked to continue this platform-upgrade work, start with whichever of the above the user names
next rather than assuming priority order from the original spec.

## UX spec scope note

A large ("master UX implementation") spec was applied partially, not exhaustively. Implemented:
the 5-screen onboarding wizard (`Onboarding.tsx`), Home as a "practice launchpad" (greeting +
TODAY'S SHED hero + TODAY'S FOCUS + secondary stats, `Dashboard.tsx`), the exit-confirmation sheet
and "Shed Complete / Your Win" completion framing (`Practice.tsx`), and the low-pressure "keep your
progress safe" account prompt (never forced at onboarding). **Not** implemented: the dedicated
pause action sheet (RESUME/RESTART/CHANGE BPM/END SHED — Practice.tsx only has exit, not pause),
adaptive/shrinking session length for short-time users, a "Playground/Free Play" mode, and a
skill-radar (Timing/Independence/Groove/Speed/Chops) progress view. If asked to continue this UX
work, start with those four gaps.

## Commands

```
npm install
npm run dev      # http://localhost:5173
npm run build
npm run test
npm run lint
npm run curriculum:validate
```
