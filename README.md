# Camera Trap Photo Analyzer

## What this app does

**Camera Trap Photo Analyzer** helps researchers and field teams turn **camera-trap photos** into a **structured wildlife log** (spreadsheet). For each image, the app records **when** the photo was taken, **what species** appeared (common name only), **how many** individuals, and **what they were doing** (foraging, moving, standing, etc.). Empty frames and human detections are handled with explicit rules.

**Today (local MVP):** User picks photos from their computer → AI analyzes each image → user **downloads a spreadsheet** (or appends to an existing log file).

**First-time users:** open **Help** in the left sidebar for the Quick Help PDF (`/WildEye_Analyzer_Quick_Help.pdf`) or email Forest First (`forestfirst.ai@gmail.com`). The guide covers folder-name rules for Excel columns (SourceFile / Senna / year / trap nights), armed-human highlighting, multi-species `+` labels, Species Rules / Mark error, and Stop / Already done. Source copies also live in [`docs/`](docs/) (Word + PDF).

**Planned (full product):** User signs in with Google → picks a **Drive folder** of trap images → AI analyzes → results **append to a Google Sheet** in the same folder (create sheet if none exists).

**Context:** Forest camera traps (e.g. India); primary subjects are wild animals; humans and blank triggers are common edge cases.

---

## Product & screens (for Stitch / UI design)

Use this section to design screens in [Stitch](https://stitch.withgoogle.com). It describes **intent**, **flows**, and **UI building blocks** for both the **current single-page app** and the **planned multi-step product**.

### Problem and user goal

| | |
|---|---|
| **User** | Ecologist, forest officer, or volunteer managing trap SD cards / Drive folders |
| **Pain** | Hundreds of photos; manual review is slow and inconsistent |
| **Goal** | One row per photo in a sheet with species, count, behavior, and timestamp |
| **Success** | Batch run completes; log is append-only and reusable for the next card dump |

### Core capabilities

1. **Ingest** — Many trap images at once (folder or multi-select).
2. **Analyze** — Vision AI per image (server-side); date/time from photo metadata, not from AI.
3. **Export** — Tabular log with fixed columns; **append** to existing log when one already exists.
4. **OneDrive photo pick** — built in code but **hidden on the main screen for now**; use local folder/files upload.
5. *(Planned)* **App-wide Google / Microsoft gate** — Require sign-in before use in production.
6. *(Planned)* **Sheets in Drive** — Append analysis rows to a Google Sheet in a Drive folder.

### Screen map

| Screen | Status | Purpose |
|--------|--------|---------|
| **Home / Analyze** | Built (local MVP) | Single scrollable page: pick files, optional CSV, run job, progress, download |
| **Import Log** | Built | Upload past analysis (.xlsx, .xls, .csv) directly to Supabase — no photos required |
| **Species Rules** | Built | Consolidated FFS Station C8 wild-animal rules + corrections log; pending preview feedback |
| **Log Library** | Built | Cloud-backed team history in Supabase (`analysis_runs`) — survives logout/login; **Completed** / **Partial** / **Failed** labels; browser cache as fallback |
| **Sign in** | Built | Shared Forest First team login + password on `/login` (split brand layout: logo + WildEye Analyzer / Team sign-in). Optional Microsoft sign-in remains for hidden OneDrive pick. |
| **Dashboard / Select from Drive** | Planned | Google Drive browse still planned |
| **From OneDrive** | Built, UI hidden | Code kept for later; main screen shows local upload only for now |
| **Output target** | Planned | Show resolved Sheet (append vs new); optional override picker |
| **Job progress** | Partial (section on Home today) | Per-file status; overall progress; errors; link to Sheet or download |
| **Job complete / Summary** | Partial | Download CSV or “Open in Google Sheets”; filename used; error list |

**MVP is one screen** with three numbered sections. **Full product** likely splits Drive browse and progress into dedicated screens or a wizard.

### User flow — local MVP (design now)

```mermaid
flowchart TD
  start[Land on Home]
  pick[Select folder or files]
  list[File list with checkboxes]
  optional[Optional upload existing CSV]
  run[Tap Run analysis]
  progress[Progress bar and per-file status]
  done[Download CSV]
  start --> pick --> list
  list --> optional
  optional --> run
  run --> progress --> done
```

### User flow — full product (design target)

```mermaid
flowchart TD
  signin[Sign in with Google]
  folder[Choose Drive folder]
  images[Select images in grid]
  sheet[Confirm output Sheet append or create]
  run[Run analysis]
  poll[Job progress]
  open[Open Google Sheet]
  signin --> folder --> images --> sheet --> run --> poll --> open
```

### Screen spec: Home / Analyze (current UI)

**Layout:** Single column, max width ~900px, centered. Dark forest-themed palette (dark background `#0f1410`, cards `#1a221c`, accent green `#5cb87a`).

| Zone | Content | Components |
|------|---------|------------|
| **Sidebar brand** | Forest First + product | Large circular **Forest First** logo (`public/ffs-logo.png`, circle-only / no black box); title **WildEye Analyzer** |
| **Sidebar Help** | Onboarding + contact | **Help** expands to: Quick Help guide (PDF) and **Email Forest First** (`mailto:forestfirst.ai@gmail.com`) |
| **Species Rules** | Rule book | Under Import Log: full Station C8 rules, git corrections log, and pending preview feedback |
| **Header** | Session context | Sticky top bar: session / filename, running status, **Stop** when analyzing |
| **Global error** | Validation / API errors | Banner (red border); e.g. over recommended file count, missing API key, HEIC rejected |
| **Section 1 — Select images** | Ingest | Section card; labels “Folder” and “Or individual files”; native file inputs; hint text (formats, recommended 50); toolbar: Select all, Deselect all, Remove selected; scrollable **file list** (checkbox + filename); counter “N of M selected” |
| **Section 2 — Optional log** | Append mode | Section card; CSV file input; hint “Will append to: {filename}” when chosen |
| **Section 3 — Run analysis** | Action + feedback | Primary **Analyze** when idle; while running, **Stop** (header + sticky bar) cancels further batches; secondary **Download {filename}** when ready; **progress bar** + “completed / total”; **status list** per file |

**Per-file status labels (use color in design):**

| Status | Label | Meaning |
|--------|-------|---------|
| `pending` | Pending | Queued |
| `analyzing` | Analyzing… | LLM in progress |
| `done` | Done | Row written |
| `error` | Error | Failed; show message after filename |

**Primary actions**

| Button | State | Action |
|--------|-------|--------|
| Analyze | Enabled when ≥1 file selected and idle | Starts batch (may split into many small uploads on Vercel) |
| Stop | Visible while uploading/analyzing | Stops further batches; in-flight photo may finish; tap Analyze again for remaining |
| Download …xls | Visible when job completed or stopped with results | Excel spreadsheet; **Human (armed)** rows highlighted in red |

**Empty states**

- No files yet: only file inputs and format hint (no list).
- No optional CSV: section 2 still visible with explanation of append behavior.

**Copy suggestions for Stitch**

- Title: **Camera Trap Analyzer**
- Subtitle (MVP): “Select trap photos, analyze with AI, download your wildlife log.”
- Subtitle (product): “Connect Google Drive, analyze trap photos, update your spreadsheet automatically.”
- Section titles: “1. Select images”, “2. Optional existing log (append)”, “3. Run analysis”
- Primary CTA: **Run analysis**
- Secondary CTA: **Download CTA_YYYY-MM-DD_HHmmss.xls** (unique per run; armed humans in red)

### Screen spec: Dashboard / Drive (planned)

| Zone | Content |
|------|---------|
| Folder input | URL or ID of Drive folder containing trap images |
| Image grid | Thumbnail, filename, checkbox; Select all; filter hint e.g. `IMG_*` |
| Sheet resolver | “Appending to: {sheet name}” or “Will create: Camera_Trap_Analysis_{date}”; optional “Choose different sheet” |
| CTA | **Run analysis** (same job model as MVP) |

### Output table (design data grid / Sheet preview)

Each analyzed photo becomes **one row**. Designers can mock this as a table or Google Sheet.

| Column | Example | Notes |
|--------|---------|-------|
| Photo Name | `IMG_0421.JPG` | Filename |
| Date | `18-Feb-2026` | From EXIF; not AI |
| Timestamp | `2:39 PM` | 12-hour clock |
| Species Name | `Sambar deer` or `No animal – empty forest floor` | Common name or scene description |
| Number of Individuals | `2` or `No animals visible` | Count when animal present; descriptive text when none |
| Behavior | `moving` or `Static view; vegetation only` | Activity enum or scene description when no animal |
| Status | `Success` | `Success` or `Error` |

**Business rules for content design**

- No animal → **Species Name** describes the scene (`No animal – …`); **Number of Individuals** and **Behavior** use short descriptive text (not "Not Applicable").
- Humans → Species = **Human** (optionally “Human (N individuals)”).
- Unclear → Species = **Unidentified**; avoid rare-species guesses.

### Error and edge cases (include in prototypes)

- More than the recommended 50 files → soft notice (uploads still allowed; split into batches).
- HEIC / HEIF uploaded → reject with clear message (MVP).
- Missing OpenAI key (dev) → “API key not configured” on run.
- Partial batch failure → some rows Done, some Error; job can still complete with downloadable CSV for successes.
- Append CSV with wrong header → job failed; banner with parse error.

### Design notes

- **Tone:** Field research / conservation; calm, readable, not playful.
- **Density:** One main task per screen section; progress visible during long batches.
- **Accessibility:** Progress bar with `aria-valuenow`; status not color-only (text labels).
- **Future auth screen:** Trust copy for Google scopes (read photos, edit spreadsheet).

---

## Path A (current) — local MVP enhancements

| Feature | Status |
|---------|--------|
| HEIC / HEIF upload (server converts to JPEG) | Done |
| Thumbnails + click row to **preview** image and results | Done |
| **Log Library** (Supabase `analysis_runs` + browser cache; completed / partial / failed) | Done |
| **Import Log** — Excel/CSV upload to Supabase (sidebar) | Done |
| **Empty-frame skip** (no LLM on uniform frames) | Done |
| **Burst deduplication** (shots within 2s share one LLM call; Human/empty not copied) | Done |
| Railway deploy config (`railway.toml`, `/api/health`) | Done |
| Vercel deploy (sync analysis in one request) | Done |
| Auto-split large uploads under Vercel ~4.5 MB body limit | Done |

Optional env: `SKIP_EMPTY_FRAMES`, `EMPTY_STDEV_THRESHOLD`, `BURST_GAP_MS`, `DEDUPE_BURST` — see [.env.example](.env.example).

### Host on Vercel

Vercel runs **serverless** functions. This app finishes analysis **inside** `POST /api/jobs` on Vercel (no background job + poll), so you do not get “session expired” from a different instance.

1. Import the GitHub repo in [vercel.com](https://vercel.com) (or connect the existing `cameratrapanalyzer` project).
2. **Settings → Environment Variables** (Production + Preview):

   | Variable | Value |
   |----------|--------|
   | `OPENAI_API_KEY` | OpenRouter `sk-or-v1-...` or OpenAI `sk-...` |
   | `OPENAI_BASE_URL` | `https://openrouter.ai/api/v1` (OpenRouter only) |
   | `LLM_MODEL` | e.g. `google/gemini-3.8-flash` or `openai/gpt-4o-mini` (OpenRouter) |
   | `OPENROUTER_SITE_URL` | `https://YOUR-APP.vercel.app` |
   | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Optional cloud save |
| `WILDEYE_ACCESS_USERNAME` | **Required on Vercel Production** — shared team login ID |
| `WILDEYE_ACCESS_PASSWORD` | **Required on Vercel Production** — shared team password |
| `WILDEYE_SESSION_SECRET` | Recommended — signs the login cookie |

3. **Redeploy** after adding or editing variables (Deployments → … → Redeploy).
4. Limits: Hobby ~**60s** / Pro up to **300s** per request (`maxDuration`). Vercel also caps each **request body at ~4.5 MB**. Large folder uploads are **split into small batches** (1 photo per request on `*.vercel.app`), images are **shrunk in the browser** after reading EXIF, and a failed batch **does not stop** the rest of the folder. Watch for **Batch N/M…**. **Stop** cancels further batches immediately (the photo already in flight on the server may finish). Tap **Analyze** again to continue with remaining photos.
5. For long multi-minute batches with live progress bars, prefer **Railway** (long-lived Node server + polling).

If analysis shows **Invalid URL**: `OPENAI_BASE_URL` is wrong (quotes, missing `https://`, or a pasted key). Edit it to exactly `https://openrouter.ai/api/v1` with no quotes, then Redeploy. Do not **Add** a name that already exists — **Edit** it.

If analysis completes but shows **Invalid supabaseUrl**: `SUPABASE_URL` on Vercel is wrong. **Edit** it to exactly `https://YOUR_PROJECT_REF.supabase.co` (Supabase → Settings → General → **Project URL** — **not** the `supabase.com/dashboard/...` link). No quotes. Redeploy.

If you see **ENOTFOUND** / **Supabase project host not found**: the Project URL on the server points at a **deleted or wrong** host (DNS cannot find it). Create or open a live project in Supabase → Settings → General → copy **Project URL** + Settings → API Keys → **Secret** key (`sb_secret_...`). Put both in **Vercel → Settings → Environment Variables → Production** and in `.env.local`, then **Redeploy**. Confirm with `/api/health` → `"connected": true`.

If analysis succeeds but **no rows in Supabase**: open `https://YOUR-APP.vercel.app/api/health`. You want `"connected": true` and `"urlHost": "YOUR_PROJECT_REF.supabase.co"`. If `connected` is `false`, the `error` and `keyKind` fields say why. `keyKind` must be `sb_secret` (or `legacy_jwt`). Copy URL + Secret key from working `.env.local` into Vercel **Production**, then Redeploy. After a successful run, the sidebar should say **Saved N rows to Supabase**.

### Mobile (Vercel)

Use the same Vercel URL on your phone browser (Chrome or Safari).

1. Open the site → tap the **menu** (☰) for Analysis, Log Library, or Import Log.
2. On **Analysis**, tap **Choose photos**.
3. In the phone’s file picker, open **Google Drive** (or Files) and select trap images (recommended 50 per session; more is allowed).
4. Tap **Run Analysis** on the sticky bar at the bottom. Wait for **Analyzing…** to finish (on Vercel this can take a bit for each new batch).
5. When finished, tap the download icon for the CSV (and check Supabase if configured). If a photo shows **Already done**, it was already in your log/Supabase — it will not be re-analyzed.

Drive access is through the **phone’s picker**, not Google sign-in inside the app. Prefer small batches on Vercel Hobby (~60s limit). If Analyze returns instantly with an error about an **empty** photo, open that file once in Google Drive (so it downloads), then **Choose photos** again. Desktop layout (folder upload + wide table) is unchanged on larger screens.

### Host on Railway

1. Push this repo to [GitHub](https://github.com/rajeshpclearning-sudo/cameratrapanalyzer).
2. Open [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → select `cameratrapanalyzer`.
3. Set **Variables** on the `cameratrapanalyzer` service (copy values from `.env.local`):

   | Variable | Value |
   |----------|--------|
   | `OPENAI_API_KEY` | Your OpenRouter `sk-or-v1-...` key |
   | `OPENAI_BASE_URL` | `https://openrouter.ai/api/v1` |
   | `LLM_MODEL` | e.g. `google/gemini-3.8-flash` or `openai/gpt-4o-mini` |
   | `OPENROUTER_SITE_URL` | `https://cameratrapanalyzer-production.up.railway.app` (your public domain) |
   | `SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` (not the dashboard link) |
   | `SUPABASE_SERVICE_ROLE_KEY` | Secret key from Supabase → Settings → API Keys |
| `WILDEYE_ACCESS_USERNAME` | Shared Forest First team login ID (required in Production) |
| `WILDEYE_ACCESS_PASSWORD` | Shared Forest First team password (required in Production) |
| `WILDEYE_SESSION_SECRET` | Long random string to sign session cookies |

   `.env.local` on your laptop does **not** affect Railway — copy these into Railway **Variables** or use the sync script below.

   **CLI (after `railway login` and `railway link` in this repo):**
   ```bash
   ./scripts/railway-sync-env.sh
   railway redeploy
   ```

   `railway-sync-env.sh` pushes OpenRouter vars and Supabase vars (when present in `.env.local`). After deploy, check `https://YOUR-DOMAIN/api/health` — `supabaseConfigured` should be `true`.

   Optional: `LLM_CONCURRENCY=2`, `SKIP_EMPTY_FRAMES=true`, `BURST_GAP_MS=2000`
4. **Settings** → **Networking** → **Generate domain** (e.g. `*.up.railway.app`).
5. Open the public URL — health check: `https://YOUR-DOMAIN/api/health` (includes `llmModel`, e.g. `google/gemini-2.5-flash-lite`, plus Supabase status)

#### Service shows “Online” but you don’t see a website

Railway’s project canvas only shows a green **Online** badge on the service card — it does **not** show your public URL until you add one.

1. Click the **cameratrapanalyzer** service (not just the project background).
2. Open the **Settings** tab (gear icon in the left sidebar for that service).
3. Scroll to **Networking** → **Public Networking**.
4. Click **Generate Domain** (or **+ Domain**). Copy the `something.up.railway.app` link.
5. Open that URL in a new browser tab. You should see **WildEye Analyzer**. Test: `https://YOUR-DOMAIN/api/health` → `{"ok":true}`.
6. If the domain returns **502** or a blank page: open **Deployments** → latest deploy → **View logs**. Fix build errors, ensure `OPENAI_API_KEY` is set, then **Redeploy**.

#### Page looks unstyled (plain white/grey, visible “Choose Files” buttons)

The HTML is loading but **CSS is not**. You’ll see default browser fonts and native file pickers instead of the dark WildEye layout.

1. **Local:** stop the dev server, then run:
   ```bash
   rm -rf .next node_modules
   npm install
   npm run dev
   ```
   Open http://localhost:3000 and hard-refresh (**Cmd+Shift+R** on Mac).
2. Confirm `npm install` finishes without errors and that `node_modules/tailwindcss` exists.
3. In the browser **Network** tab, check that `/_next/static/css/*.css` returns **200** (not 404).
4. **`nextjs-portal` in the DOM** is only the Next.js dev overlay in development — it is not an error and can be ignored.

#### “Run Analysis” fails (e.g. “string did not match the expected pattern”)

That Safari message usually means the server returned a **non-JSON error** (often HTTP 500 with an empty body). Common causes:

1. **`OPENAI_API_KEY` missing** in Railway **Variables** — add it and redeploy.
2. **`sharp` / image processing** on Linux — use `npm run start` (not standalone `server.js`) and keep `outputFileTracingIncludes` for `sharp` in `next.config.ts` (already in repo).
3. Check **Deploy logs** while clicking Run Analysis; look for `sharp` or `OPENAI` errors.

**CLI (optional):** `brew install railway`, `railway login`, `railway link`, `railway up`, then set variables in the dashboard.

Note: Job progress is stored in memory (single instance). Restarts clear in-flight jobs.

---

## Local MVP — developer setup

Runnable **local flow** — no Google sign-in, no app login. Pick images on your machine, analyze via OpenAI, download (or append to) a CSV. Optionally copy each new analysis row to your personal **Supabase** database (server-side only; see below).

### Prerequisites

- Node.js 18+
- [OpenAI API key](https://platform.openai.com/api-keys)

### Setup

```bash
cd "Camera Trap Cursor"
npm install
cp .env.example .env.local
# Edit .env.local and set OPENAI_API_KEY=sk-...
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Troubleshooting local dev

If the page shows a **Runtime Error** (for example React error #299 or a webpack crash), the dev cache is often stale — especially after running `npm run build` while `npm run dev` is still running.

1. Stop the dev server (`Ctrl+C` in the terminal).
2. Clear the cache and restart:

```bash
npm run dev:clean
```

3. Hard-refresh the browser (`Cmd+Shift+R` on Mac, `Ctrl+Shift+R` on Windows).
4. If the error persists only in Cursor’s built-in browser, try **Chrome or Safari** — some browser extensions inject scripts that can trigger React #299 on a broken page.

### Usage

1. **Select images** — on desktop: **Upload local folder** or **Individual local files**. On phone: **Choose photos**. JPEG, PNG, WebP, HEIC; recommended 50. Tap a row/card to preview. (**From OneDrive** is hidden for now.)
2. **Optional existing log** — upload a `Camera_Trap_Analysis*.csv` to **append** new rows (header must match spec below).
3. **Run analysis** — progress per file; **date/time come from the photo’s EXIF** (`DateTimeOriginal` when the trap took the shot), read from the **original** file bytes before any resize. If the image has no EXIF (some phone/Drive exports strip it), the app falls back to the file’s last-modified time (often “today”). Before calling the AI, the server checks your **session CSV** and **Supabase** for the same **Photo Name**. Matches are marked **Already done** (no new AI call, no second database row). Tap **Stop** anytime to halt remaining photos (the one already uploading may finish). After a stop or a full run, **upload more photos** in the same session — new uploads are auto-selected, already-analyzed photos are skipped, and **Analyze N new photo(s)** only processes waiting rows; results append to the session CSV (and Supabase when configured). Use **Clear results & re-analyze all** to wipe session memory; photos still in Supabase remain skipped unless you delete those rows in Table Editor first.
4. **Download results** — Excel file `CTA_YYYY-MM-DD_HHmmss.xls` (opens in Excel/Sheets). Includes folder fields and field-team flags (**Has Human**, injury/foreign on animal, expert review, foreign object in scene). **Human (armed)** rows are **red**; other human rows **blue**; injury/expert/foreign flags **yellow**. Filter those columns in Excel — no separate ZIP. Plain CSV: `/api/jobs/[id]/download?format=csv`.
5. **Optional Supabase** — when configured, each **newly analyzed** row in a finished job is inserted into `camera_trap_sightings` (rows from an uploaded existing CSV or earlier session rows are not re-inserted). Finished jobs (including partial/failed) are also upserted into **`analysis_runs`** for Log Library (survives logout).
6. **Import Log** (sidebar) — upload a past analysis file in **Excel** (`.xlsx`, `.xls`) or **CSV** with the same column header as below. Preview rows, then **Import to Supabase**. If this browser imported a file with the **same filename** before, a warning appears and you must click **Import anyway** (tracking is per-browser in localStorage, not across devices). Re-importing still adds duplicate rows to Supabase.

### Optional: Supabase backup (personal, no login)

**Team sign-in:** Production requires a shared Forest First **login + password** (`WILDEYE_ACCESS_USERNAME` + `WILDEYE_ACCESS_PASSWORD`). Your Next.js server writes to Supabase using a secret key in `.env.local` / Vercel (never in the browser).

**Option A — from Cursor (Supabase MCP):**

1. Create a [personal access token](https://supabase.com/dashboard/account/tokens) (one-time “login” for Cursor — not your app).
2. **Cursor → Settings → MCP → supabase** — if you see `SUPABASE_ACCESS_TOKEN`, paste the `sbp_...` token there. Toggle **supabase** off, then on. Fully restart Cursor if tools still say Unauthorized.
3. Ask the agent: *Create project camera-trap in Mumbai and run supabase/schema.sql.*

**MCP looks green but tools fail?** The server can run without a valid token. The green dot only means the MCP process started; Supabase API calls need the `sbp_...` token in that server’s env (step 2).

**Option B — one command:**

```bash
# Token from https://supabase.com/dashboard/account/tokens
SUPABASE_ACCESS_TOKEN=sbp_... npm run setup:supabase
```

Creates project `camera-trap` in Mumbai (`ap-south-1`) and runs [`supabase/schema.sql`](supabase/schema.sql).

**Option C — Supabase website:**

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → **New query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and **Run**.
3. Copy two values into `.env.local` (see below — Supabase moved them in the dashboard).
4. Restart `npm run dev`.
5. Run an analysis. In Supabase **Table Editor → camera_trap_sightings**, you should see one row per newly analyzed photo. **Log Library** needs table **`analysis_runs`** — if you created the project from an older `schema.sql`, also run [`supabase/migrations/20261127_analysis_runs.sql`](supabase/migrations/20261127_analysis_runs.sql) once in the SQL Editor.

Columns match the log sheet: photo name, date, time, species, individuals, behavior, status, **Has Human / injury / expert-review / foreign-object flags**, plus `job_id` and `created_at`. If env vars are missing, the app works as before (CSV/Excel only).

**Existing Supabase projects:** run these once in SQL Editor if missing:
1. [`supabase/migrations/002_align_log_columns.sql`](supabase/migrations/002_align_log_columns.sql) (`individual_count` → text, add `status`)
2. [`supabase/migrations/20261118_review_flag_columns.sql`](supabase/migrations/20261118_review_flag_columns.sql) (Has Human, injury/foreign, expert review, scene foreign objects)
3. [`supabase/migrations/20261122_enable_rls.sql`](supabase/migrations/20261122_enable_rls.sql) (enable RLS — server Secret key still works; browser/anon cannot read/write)

#### Where to find URL and secret key (camera-trap project)

**A — Project URL**

1. In the left sidebar, click **Settings** (gear icon).
2. Click **General** (under Configuration).
3. Find **Project URL** (looks like `https://something.supabase.co`).
4. Paste into `.env.local` as `SUPABASE_URL=...`

Shortcut: while in your project, the browser address bar often looks like `.../project/abcdefghij.../` — your URL is `https://abcdefghij.supabase.co` (same `abcdefghij` as in that link).

**B — Secret key for the app** (server writes rows; never put in the browser)

On **Settings → API Keys** you may see two tabs:

| Tab | What to use |
|-----|-------------|
| **Publishable and secret API keys** (default) | Under **Secret keys**, open **default** → click the **eye** icon → copy the key starting with `sb_secret_...` |
| **Legacy anon, service_role API keys** | Copy **service_role** (long key starting with `eyJ...`) |

Put either secret key in `.env.local` as `SUPABASE_SERVICE_ROLE_KEY=...` (the variable name is legacy; `sb_secret_...` works too).

Do **not** use the **publishable** key (`sb_publishable_...`) — that one is for browsers only.

**Security:** Never commit these keys to git. Never put the Secret key in `NEXT_PUBLIC_*`. RLS is **enabled** so anon/publishable keys cannot read or write; only the server Secret / service_role key (used by WildEye) can.

### CSV / Excel columns

`Photo Name,Date,Timestamp,Species Name,Number of Individuals,Behavior,Has Human,Injury/Foreign on Animal,Injury/Foreign Notes,Needs Expert Review,Expert Review Reason,Foreign Object in Scene,Foreign Object Notes,Status,SourceFile,Senna Removed/Not Removed,Year of removal,Trap nights`

- Used for analysis download, optional append log, and **Import Log** (first worksheet row for Excel). One spreadsheet for the field team — filter columns in Excel (no separate ZIP packs).
- **Import** also accepts legacy header names (`Photo name`, `Species`, `# Individuals`, etc.) and older 7-/11-column files (new flag columns default to `No`).
- **Date** format: `18-Feb-2026`. **Timestamp**: `2:39 PM`.
- **Field-team flags** (Yes/No + optional notes):
  - **Has Human** — person / body part / belongings in the frame
  - **Injury/Foreign on Animal** — wound, snare/wire, or foreign material **on** the animal (poaching signal)
  - **Needs Expert Review** — AI unsure (also auto-Yes when species is Unidentified)
  - **Foreign Object in Scene** — snare/trash/gear left in the scene (not normal vegetation). A knife/sickle held by a person is **not** this flag; that is **Human (armed)**.
- **Folder metadata** (from the trap folder name, e.g. `CN_7_FFS_2_23Feb2026_NR_2021_31`):
  - **SourceFile** — first five underscore parts (`CN_7_FFS_2_23Feb2026`)
  - **Senna Removed/Not Removed** — `NR` → `Not Removed`, `R` → `Removed` (full words in the sheet)
  - **Year of removal** — e.g. `2021`
  - **Trap nights** — e.g. `31`
  - If the folder name is incomplete, fill whatever parts are present; leave the rest blank.
- **No animal:** Species Name, Number of Individuals, and Behavior all contain descriptive text about what is seen.
- **Humans:** Species Name `Human` (or `Human (armed)`); **Has Human** = Yes. If a weapon (gun, machete, knife, sickle, or similar blade) is clearly visible with the person, Species Name `Human (armed)` (dashboard shows these in red).
- **Supabase:** the same flag columns are stored on `camera_trap_sightings` (see migration `supabase/migrations/20261118_review_flag_columns.sql`).
- See [Google Sheet output](#google-sheet-output) for full rules (same semantics as future Sheets export).

### API (for reference)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/jobs` | `multipart/form-data`: `files[]`, optional `existingCsv`. On **Vercel**, awaits the batch and returns full job status + `csvContent`. Local/Railway return `{ jobId }` and process in the background. |
| `POST` | `/api/import-sightings` | `multipart/form-data`: `file`; optional `dryRun=true` for preview only |
| `GET` | `/api/jobs/[id]` | Poll job status (local/Railway) |
| `GET` | `/api/jobs/[id]/download` | Download spreadsheet (`.xls`, armed humans in red) when complete; `?format=csv` for plain CSV |

### Optional env

- `LLM_CONCURRENCY` — parallel LLM calls (default `2`)
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — optional; persist new analysis rows to Supabase (see above)
- `WILDEYE_ACCESS_USERNAME` / `WILDEYE_ACCESS_PASSWORD` / `WILDEYE_SESSION_SECRET` — team login gate (see [Production security](#production-security))

---

## Production security

For real Forest First analysis (small trusted team):

### Built into the app

- **Shared team login + password** — `/login` is a dark split-screen (Forest First logo + **WildEye Analyzer** on the left; **Team sign-in** form on the right). Password field has a hold-to-reveal eye (shows only while pressed). Sign-in validates **both** `WILDEYE_ACCESS_USERNAME` and `WILDEYE_ACCESS_PASSWORD`, then sets a signed httpOnly cookie. All pages and `/api/*` (except `/api/health` minimal + auth routes) require sign-in when credentials are set. On **Vercel Production**, both are **required** (site stays locked if unset).
- **Sign out** in the sidebar clears the cookie.
- **Upload limits** — max 50 images/batch, 15 MB/image; import files max 10 MB and `.csv`/`.xlsx`/`.xls` only. Large folders are chunked by the UI (no per-hour job count limit).
- **Health** — public `/api/health` returns only `{ ok, service, supabaseConfigured }`; full LLM/Supabase diagnostics need a valid session.
- **Supabase RLS** — tables deny anon access; server Secret key still inserts (see migration `20261122_enable_rls.sql`).

### What the team must do

1. Put secrets only in **Vercel → Environment Variables → Production** (and `.env.local` for laptop). Never commit them.
2. Set **`WILDEYE_ACCESS_USERNAME`**, a long **`WILDEYE_ACCESS_PASSWORD`**, and ideally **`WILDEYE_SESSION_SECRET`**, then **Redeploy**.
3. Run the Supabase SQL migrations (review flags + **enable RLS**) in the SQL Editor.
4. Rotate any API keys that may have been shared in chat or screenshots.
5. Limit who has access to the Vercel project and the site URL + password.
6. Set a **spend limit / alert** on OpenRouter or OpenAI.
7. Keep Azure OneDrive redirect URIs limited to your real domain (+ localhost for dev).
8. Treat trap photos as sensitive (people/locations); keep Excel downloads inside the team.
9. Periodically export `camera_trap_sightings` (and `analysis_runs` for Log Library) from Supabase as backup. Run `supabase/migrations/20261127_analysis_runs.sql` once if that table is missing.
10. After deploy: open the site logged out → login screen; wrong password fails; correct password can analyze; `POST /api/jobs` without cookie returns **401**.

### Cursor agent skills

Project skills live in `.cursor/skills/`. **`sync-readme-on-change`** requires the agent to update this README whenever other project files change (same session). Attach or mention that skill when using Cursor on this repo.

---

## OneDrive photo pick (built — UI hidden for now)

The OneDrive picker code remains in the repo for a later release. The main analysis screen currently offers **local folder / files / Choose photos only**.

When re-enabled: Microsoft sign-in once, browse folders, add photos. Azure SPA client ID (`NEXT_PUBLIC_AZURE_CLIENT_ID`) is required. **Do not** put a user’s OneDrive password in `.env`.

## Future: hosted + Google Drive (planned)

Hosted app on **Railway** with Google OAuth, Drive folder browse, and Sheets append/create in folder. Spec below.

**Status:** Local MVP implemented; OneDrive UI hidden for now; Google Drive / Sheets-in-folder not started.

---

## Goal (full product)

Record what animals (or humans) crossed the camera trap by analyzing trap photos and logging structured rows in a spreadsheet.

1. Sign in with Google (OAuth).
2. Browse a Google Drive folder and select one or more images.
3. Analyze each selected image with a vision LLM (server-side).
4. Append one row per image to a Google Sheet.

**Primary context:** Forest camera traps in India; expect wildlife. Handle humans, empty frames, and vegetation explicitly.

---

## Google Sheet output

### Columns

| Column | Source |
|--------|--------|
| Photo name | Drive file name |
| Date of image | EXIF `DateTimeOriginal` (preferred), else Drive `imageMediaMetadata.time`, else filename parsing — **not from LLM** |
| Timestamp | Time portion from the same source as date (`HH:MM:SS`, 24h) |
| Species name | LLM — **common name only** (no scientific names) |
| Number of individuals | LLM (integer; `0` if none) |
| Behavior | LLM: `foraging`, `moving`, `standing`, `resting`, `drinking`, `running`, `unknown`, etc. |

**Header row (frozen):**  
Same as current CSV/Excel export (includes **Has Human**, injury/foreign, expert-review, and foreign-object columns) — see [CSV / Excel columns](#csv--excel-columns).

Optional later columns: `Job ID`, `Analyzed at`, `Confidence`, `Notes`, `Drive file link`.

### Rules (from project requirements)

- **No animal:** Descriptive text in **Species Name**, **Number of Individuals**, and **Behavior** (what is seen in the photo).
- **Humans:** Species = `Human` (or `Human (N individuals)`); behavior as appropriate.
- **Unclear / blurry:** Species = `Unidentified`; avoid guessing rare species.
- **Append-only** — each run adds rows; do not overwrite prior surveys.

**Which spreadsheet to use** — See **Output location** below.

### Output location (same folder as photos)

**Default behavior — append if a sheet exists, otherwise create:**

1. After the user picks a source folder, the app lists Google Sheets in that folder whose names match `Camera_Trap_Analysis*` (prefix match).
2. **If one or more match** — append new rows to the **most recently modified** sheet (one continuous log per folder).
3. **If none match** — auto-create `Camera_Trap_Analysis_YYYY-MM-DD` in that folder, write the header row, then append analysis rows.

**Optional override (UI):** User can pick a different spreadsheet in the folder before running a job; that choice applies to that run only.

**If multiple sheets match and the user does not override:** use the most recently modified sheet and show which sheet was selected in the job summary.

---

## Architecture

```mermaid
flowchart LR
  subgraph client [Browser]
    UI[React UI]
  end
  subgraph hosted [Railway]
    API[Next.js API routes]
    Auth[Google OAuth session]
    Jobs[Batch job runner]
    DB[(Postgres)]
  end
  subgraph external [External APIs]
    Drive[Google Drive API]
    Sheets[Google Sheets API]
    LLM[Vision LLM API]
  end
  UI --> API
  API --> Auth
  Auth --> DB
  Jobs --> DB
  API --> Drive
  Jobs --> Drive
  Jobs --> LLM
  Jobs --> Sheets
  API --> Jobs
```

**Client / server split**

- OAuth tokens and LLM API keys **never** run in the browser.
- Drive listing, download, EXIF parsing, LLM calls, and Sheet writes run **server-side** after the user selects files.

### Tech stack

| Layer | Choice |
|-------|--------|
| Hosting | [Railway](https://railway.app) — Web Service + PostgreSQL |
| Framework | Next.js (App Router), `output: "standalone"` |
| UI | React (e.g. shadcn/ui) — folder picker, thumbnails, multi-select, job progress |
| Google APIs | `googleapis` (Node) — Drive + Sheets |
| EXIF | `exifr` or `sharp` metadata |
| LLM | OpenAI GPT-4o **or** Google Gemini (vision); one provider via env var |
| Database | Railway Postgres + Prisma — users, OAuth tokens, jobs, job items |

---

## User flow

1. **Sign in** — Google OAuth scopes:
   - `https://www.googleapis.com/auth/drive.readonly`
   - `https://www.googleapis.com/auth/spreadsheets`
2. **Source folder** — User pastes a Drive folder URL/ID; app lists images (`image/jpeg`, `image/png`; HEIC in a later phase).
3. **Select images** — Checkbox grid with thumbnails; “Select all”; optional name filters (e.g. `IMG_*`).
4. **Output** — Resolve target Sheet (append to existing `Camera_Trap_Analysis*` in folder, or auto-create); optional manual Sheet override.
5. **Run analysis** — Background job with per-file progress; resumable on failure.
6. **Review** — Link to Sheet + per-image errors.

```mermaid
sequenceDiagram
  participant User
  participant App
  participant Google
  participant LLM
  participant Sheet

  User->>App: Sign in with Google
  App->>Google: OAuth consent
  User->>App: Choose folder and photos
  App->>Google: List and download images
  loop Each selected image
    App->>App: Parse EXIF date/time
    App->>LLM: Vision + structured JSON
    LLM-->>App: species count behavior
    App->>Sheet: Append row
  end
  User->>App: Job summary and Sheet link
```

---

## LLM analysis

### Structured response (example)

```json
{
  "species_common": "Sambar deer",
  "individual_count": 2,
  "behavior": "moving",
  "has_animal": true,
  "has_human": false,
  "notes": ""
}
```

Use JSON schema / structured output (OpenAI `json_schema` or Gemini JSON mode). Vision calls allow up to 4096 output tokens (retry once at 8192) so reasoning models such as Gemini Flash can finish the JSON; Gemini/GPT-5 calls also request low reasoning effort.

### Prompt guidelines

- Forest camera trap at **FFS Station C8, Wayanad**; **common English names** only.
- Station species rules live in [`lib/llm/ffs-c8-rules.md`](lib/llm/ffs-c8-rules.md) and are injected into **every** vision call by `lib/llm/analyze.ts`. Gaur is restricted to huge wild cattle; small long-tailed mammals (e.g. Common Palm Civet) must not be labeled Gaur.
- Agent skill for maintaining those rules: [`.cursor/skills/ffs-c8-photo-analysis/SKILL.md`](.cursor/skills/ffs-c8-photo-analysis/SKILL.md) (on accuracy feedback: update the rules file, log the correction, commit + push).
- **Partial / edge-of-frame animals** (any species — elephant, tiger, deer, etc.): make an intelligent species guess and count — do not label as empty or “partial unconfirmed”.
- **Multiple species in one frame:** list every clear species in Species Name joined with ` + ` (e.g. `Sambar Deer + Spotted Deer`); Number of Individuals is the **total** animal count.
- **Indian Wild Pig vs Asian Elephant:** striped piglets **and** plain grey-brown adult pigs with snouts, pointed ears, and thin legs are **Indian Wild Pig**. Night flash can wash the coat white; that is still **Indian Wild Pig**, not **Asian Elephant** and not **Sambar Deer**. **Asian Elephant** needs huge scale, pillar-like legs, and a trunk.
- **Canonical species names:** wildlife labels come from a fixed dimension list (`lib/species-dimension.ts`; optional Supabase `species_dimension` table). Examples: Spotted Deer, Asian Elephant, Indian Wild Pig, Common Leopard — not aliases like Chital, Elephant, Wild Boar, Leopard.
- **Area constraints:** both **Grey Mongoose** and **Stripe-necked Mongoose** occur (do not default all to Stripe-necked). **Jackal** is absent. **Large Indian Civet** does not occur in Kerala — never use those labels.
- **Golden references:** verified example photos live under [`test-fixtures/golden/`](test-fixtures/golden/) (e.g. Common Palm Civet). Traits from these examples are written into `ffs-c8-rules.md` so every analysis benefits even without attaching the images each time.
- **Humans:** classify per frame only (burst dedupe does not copy Human or empty labels to neighbors). Count people in that photo; also treat clear **belongings** (bag, sandals) and **body parts** (fingers/hand at camera) as Human — not empty.
- **Armed humans:** if a person clearly carries a weapon (gun, machete, knife, sickle, or similar blade), species is **Human (armed)** and that row is highlighted **in red** on the analysis dashboard, in the photo preview, and in the downloaded `.xls` spreadsheet (plain CSV cannot store colors). A blade in the person’s hand is a weapon, not **Foreign Object in Scene**.
- **Species Rules** (sidebar, under Import Log): reads [`lib/llm/ffs-c8-rules.md`](lib/llm/ffs-c8-rules.md) and [`lib/llm/ffs-c8-corrections-log.md`](lib/llm/ffs-c8-corrections-log.md). When rules are tightened and **committed to GitHub**, the page updates on the next deploy.
- **Preview feedback:** open a photo → **Mark error / add feedback**. Comments are stored (`POST /api/feedback`) and injected into the **next** vision analysis. Optional Supabase table `analysis_feedback` (see `supabase/schema.sql`) keeps feedback across serverless restarts.
- Count **visible** individuals only (including animals inferred from a clear partial body).
- Behavior enum: `foraging`, `moving`, `standing`, `resting`, `drinking`, `running`, `unknown`, `N/A`.
- **Do not** ask the LLM for date or time — use EXIF and Drive metadata only.
- Resize/compress images before the API call (see token savings below).

### Idempotency (Phase 2)

Store `fileId + modifiedTime`; skip or offer re-analyze for unchanged files.

---

## Reducing LLM token usage

| Area | Tactics |
|------|---------|
| **Image** | Resize to 768–1024px long edge; JPEG ~80–85%; OpenAI `detail: "low"` when subject is large; burst dedup (Phase 2); ROI crop / empty-frame skip (Phase 2) |
| **Prompt** | Short system prompt; JSON-only reply; no date/time in prompt |
| **Workflow** | User multi-select only; cache by file ID; skip photo names already in session CSV / Supabase; cheaper model for triage (Phase 2); batch APIs for overnight jobs |
| **MVP** | Resize + JPEG, short prompt, EXIF-only datetime, multi-select |

Rough savings: downscaling 50–80% image tokens; skipping empty frames 30–70% fewer calls; burst dedup 20–50% fewer calls.

---

## Railway deployment

### Services

- **Web** — Next.js from GitHub (Nixpacks or `railway.toml` / optional `Dockerfile` for `sharp`).
- **PostgreSQL** — Official Railway Postgres linked to the web service (`DATABASE_URL` auto-injected).

### Postgres options

| Option | When to use |
|--------|-------------|
| **Railway PostgreSQL** (recommended) | MVP — tokens, jobs, progress. **Postgres 16**, pinned major version. |
| **Railway PostgreSQL HA** | Production failover; optional later. |
| **External Postgres** (Neon, Supabase) | DB separate from Railway; set `DATABASE_URL` manually. |
| **Marketplace** (pgvector, PostGIS, Timescale) | Not needed for v1. |

### Build and run

- `next.config.js`: `output: "standalone"`.
- Build: `npm run build` (+ `prisma generate`).
- Start: `node .next/standalone/server.js`.
- Migrations: `npx prisma migrate deploy` on deploy (release command or Railway shell).

### Environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | From Postgres plugin |
| `AUTH_SECRET` | Session encryption |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth |
| `NEXTAUTH_URL` | e.g. `https://<service>.up.railway.app` |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Vision LLM |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Optional: persist analysis rows to external Supabase |

### OAuth redirect (Google Cloud Console)

`https://<your-service>.up.railway.app/api/auth/callback/google`  
(or your custom domain). Use a custom domain before moving OAuth consent to **Published**.

---

## Prerequisites (before implementation)

1. **Google Cloud** — Drive API + Sheets API enabled; OAuth web client; consent screen (Testing → Published when ready).
2. **LLM provider** — OpenAI or Gemini API key.
3. **Railway account** — GitHub-connected project: Web Service + **Railway PostgreSQL (Postgres 16)**.
4. **Domain** (optional) — Custom domain on Railway for stable production OAuth.

---

## Google Cloud setup checklist

1. Create GCP project; enable **Google Drive API** and **Google Sheets API**.
2. Configure OAuth consent screen and scopes (see User flow).
3. Create **OAuth 2.0 Client ID (Web)** with Railway redirect URI.
4. Deploy to Railway; set environment variables; run Prisma migrations.

---

## Planned project structure

```
├── public/
│   ├── ffs-logo.png                # Forest First circular badge (sidebar hero)
│   └── WildEye_Analyzer_Quick_Help.pdf  # First-time user guide (sidebar Help)
├── docs/
│   ├── WildEye_Analyzer_Quick_Help.docx
│   └── WildEye_Analyzer_Quick_Help.pdf
├── app/
│   ├── page.tsx                    # Landing + sign-in
│   ├── dashboard/page.tsx          # Folder browse + select + run
│   └── api/
│       ├── auth/[...]/route.ts
│       ├── drive/folders/route.ts
│       ├── drive/files/route.ts
│       ├── jobs/route.ts
│       └── jobs/[id]/route.ts
├── lib/
│   ├── google.ts
│   ├── exif.ts
│   ├── llm/analyze.ts
│   ├── llm/ffs-c8-rules.md       # FFS Station C8 species rules (every vision call)
│   ├── llm/ffs-c8-corrections-log.md  # Corrections shown in Species Rules UI
│   ├── feedback-store.ts         # Preview error feedback → next analysis
│   ├── upload-chunks.ts          # Split large uploads under Vercel 4.5 MB body limit
│   ├── supabase.ts               # Optional Supabase client (server)
│   ├── persist-sightings.ts      # Insert analysis rows after jobs
│   ├── analysis-runs.ts          # Log Library cloud history (analysis_runs)
│   ├── job-history.ts            # Browser cache for Log Library
│   ├── sheets.ts                 # Resolve append vs create, append rows
│   └── jobs.ts
├── supabase/schema.sql           # One-time table setup for optional backup
├── supabase/migrations/20261127_analysis_runs.sql
├── prisma/schema.prisma
├── railway.toml
└── .env.example
```

---

## Phased delivery

### Phase 1 — MVP

- Google sign-in; Drive folder listing; multi-select images
- EXIF date/time; LLM analysis; append-or-create Sheet in same folder
- Job progress UI

### Phase 2 — Operations

- Skip already-analyzed files (same Sheet, by Drive file ID)
- Job log; retry failed images only
- Species summary report
- Empty-frame skip; burst deduplication

### Phase 3 — Optional

- Regional species checklist validation
- HEIC → JPEG server-side
- Email/Slack on batch complete

---

## Out of scope for v1

- Local file upload without Drive
- Scientific names in the Sheet
- Automatic folder watch / scheduled cron

---

## Security

| Concern | Approach |
|---------|----------|
| OAuth | Web client; redirect URIs for Railway (and previews if used) |
| Tokens | Encrypt refresh tokens in Postgres; httpOnly secure cookies |
| LLM keys | Railway env only |
| Access | Google sign-in required; no anonymous use |
| Batches | Async jobs + polling — not one HTTP request for entire folder |
| File size | Cap downloads (e.g. 15 MB); downscale before LLM |

---

## Cost (rough)

- **LLM:** ~$0.01–0.05 per image; ~500 images ≈ $5–25 per batch (model-dependent).
- **Google APIs:** Usually within free tier for typical volumes.
- **Railway:** ~$5–20/mo for light use (web + Postgres; check current pricing).

---

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Wrong species | Structured JSON; allow `Unidentified` |
| Missing EXIF | Drive metadata → filename → avoid LLM for datetime |
| Token expiry | Refresh tokens; re-auth prompt |
| Long batches | Background jobs on Railway |
| HEIC files | Convert or clear error in v1 |

---

## Implementation todos

- [x] Local MVP + Path A: HEIC, thumbnails, preview, log library, empty/burst optimizations
- [x] Optional Supabase persistence for analysis rows (no app auth)
- [x] Railway deploy files (`railway.toml`, health check)
- [x] Optional OneDrive pick (MSAL + Graph browse; browser-cached Microsoft login)
- [ ] Document GCP setup (Drive, Sheets, OAuth, redirect URIs)
- [ ] Google OAuth + Prisma on Railway Postgres
- [ ] Drive folder browser (thumbnails, multi-select)
- [ ] Google Sheet resolve: append to existing `Camera_Trap_Analysis*` in folder, else create
- [ ] Railway deploy

---

## License

TBD.
