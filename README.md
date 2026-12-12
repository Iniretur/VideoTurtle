# 🐢 VideoTurtle

> **Русская документация (Russian Guide):** [README.ru.md](./README.ru.md)

**VideoTurtle** is a local, Human-in-the-Loop Content Research & Compilation Web Application built for YouTube content researchers. It streamlines daily video research—extracting candidate visuals, tracing official brand/creator sources to prevent copyright strikes, drafting concise 2-sentence Russian descriptions with Gemini AI, and appending formatted entries with resized screenshots directly into Google Docs in one click.

---

## Key Highlights

- **100% Russian User Interface:** Clean, distraction-free workspace designed for non-technical researchers.
- **Strict Platform ToS Compliance:** Uses official APIs (YouTube Data API v3, official oEmbed endpoints, SerpApi / Google Cloud Vision, Gemini API, and Google Docs/Drive OAuth 2.0 with minimal `documents` + `drive.file` scopes). No unauthorized scrapers or paywall bypasses.
- **Zero `.env` Editing Required:** Built-in **Настройки (Settings)** drawer with masked API key inputs, **"Проверить подключение" (Test Connection)** diagnostics, and 1-click **`credentials.json` file upload** from Google Cloud Console.
- **Exact Google Docs Export Structure:** Appends `Heading 3` numbered title -> `<= 2 sentence` Russian description -> clickable timestamped link (with optional `- ориг` suffix) -> `credit: @handle / Service` -> subscriber count -> aspect-ratio-preserved screenshot (`<= 450pt` width).
- **One-Click Local Launchers & Safe Manual Updates:** Ships with `start.bat` (Windows) and `start.command` (macOS/Linux), plus `update.bat` / `update.command`. All user keys and OAuth tokens live in `data/` (`data/config.json`, `data/tokens.json`), excluded from release `.zip` bundles so upgrading never erases your setup.

---

## Project Structure

```text
VideoTurtle/
├── .github/workflows/
│   ├── ci.yml                  # Automated typecheck, backend/frontend tests & build on push/PR
│   └── release.yml             # Packages ready-to-run .zip & publishes to GitHub Releases on v*.*.* tags
├── data/                       # Gitignored local persistence (config.json, tokens.json, uploads/)
├── scripts/
│   └── package-release.mjs     # Release bundler excluding data/ and .env
├── server/                     # Express + TypeScript backend & static bundle host
│   ├── app.ts                  # REST API (/api/analyze, /api/find-origin, /api/generate-description, /api/export-doc, /api/settings, /api/auth/google, /api/health)
│   ├── config.ts               # Persistent data/config.json manager with .env fallback & credentials.json parser
│   ├── index.ts                # Local HTTP server entry point
│   └── services/               # URL/timestamp parser, YouTube/oEmbed analyzer, Origin ranker, Gemini validator, Google OAuth & Docs builder
├── src/                        # React (Vite) + Tailwind CSS frontend (100% Russian UI)
│   ├── App.tsx                 # Main Human-in-the-Loop workspace
│   └── components/             # Header, AnalyzeBar, FrameSelector, OriginResults, EntryEditor, GoogleDocExport, SettingsDrawer, HelpModal
├── tests/
│   ├── backend/                # Vitest + Supertest unit & integration tests
│   └── frontend/               # Vitest + React Testing Library UI & workflow tests
├── start.bat                   # Windows 1-click launcher
├── start.command               # macOS / Linux 1-click launcher
├── update.bat                  # Windows safe update helper
├── update.command              # macOS / Linux safe update helper
├── README.md                   # English documentation
└── README.ru.md                # Russian documentation
```

---

## 1. Step-by-Step Installation Guide (Windows & macOS)

### Step 1: Install Node.js (One-Time Prerequisite)
VideoTurtle runs locally on a lightweight Node.js runtime:
1. Visit [https://nodejs.org/](https://nodejs.org/) and download the **LTS** installer (**v20 or newer**).
2. Run the installer with default settings.

### Step 2: Download VideoTurtle from GitHub Releases
1. Open the repository's **Releases** page on GitHub (`https://github.com/Iniretur/VideoTurtle/releases`).
2. Download the latest **`VideoTurtle-vX.Y.Z.zip`** archive under **Assets**.
3. Extract the `.zip` archive into a permanent folder (for example, `Documents\VideoTurtle` on Windows or `~/Applications/VideoTurtle` on macOS).
   > **Important (Windows):** Always extract the `.zip` first—do not double-click `start.bat` from inside the unextracted ZIP preview window.

### Step 3: Launch the Application
- **On Windows:** Double-click **`start.bat`**.
- **On macOS / Linux:** Double-click **`start.command`**.

On first launch, the script automatically verifies Node.js, installs runtime libraries if missing, starts the local server on `http://localhost:3000`, and opens your default web browser automatically. Keep the terminal window open while working.

---

## 2. Step-by-Step Configuration Guide (API Keys & Google OAuth)

You do **not** need to edit any configuration files manually. Click **«Настройки»** (top-right gear button) in VideoTurtle to configure everything from the UI.

### A. Create a Google Cloud Project & Enable APIs
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in with your Google account.
2. Click the project dropdown at the top -> **New Project** -> name it `VideoTurtle` -> click **Create**.
3. Navigate to **APIs & Services -> Library** and enable these **3 required APIs**:
   - **YouTube Data API v3**
   - **Google Docs API**
   - **Google Drive API**
   - *(Optional)* **Cloud Vision API** — only if you prefer Google Cloud Vision instead of SerpApi for reverse image search.

### B. Get Your YouTube Data API v3 Key
1. Go to **APIs & Services -> Credentials**.
2. Click **+ Create Credentials -> API key**.
3. Copy the generated key (`AIzaSy...`) and paste it into **`YouTube Data API Key (v3)`** inside VideoTurtle's **Настройки** drawer.

### C. Configure Google OAuth Consent Screen (Crucial Step!)
1. In Google Cloud Console, open **APIs & Services -> OAuth consent screen** (or **Google Auth Platform -> Audience**).
2. Choose **External** user type and click **Create**.
3. Fill in the required fields:
   - **App name:** `VideoTurtle Local`
   - **User support email & Developer contact email:** your Gmail address.
4. Click **Save and Continue** through Scopes (no manual scope selection needed here).
5. **CRITICAL — Add Yourself as a Test User:**
   Under **Test users** (or **Audience -> Test users**), click **+ Add Users**, enter **your own Gmail address** (the one that owns your Google Docs), and save!
   *(Skipping this step causes Error 403 `Access blocked` during login.)*

### D. Create & Import `credentials.json` for Google Docs Export
1. Go to **APIs & Services -> Credentials** -> click **+ Create Credentials -> OAuth client ID**.
2. Select **Application type:** `Web application`.
3. Under **Authorized redirect URIs**, click **+ Add URI** and paste:
   ```text
   http://localhost:3000/api/auth/google/callback
   ```
   *(If you changed the port in VideoTurtle Settings, copy the exact Redirect URI shown inside the Settings drawer.)*
4. Click **Create**, then click **Download JSON** to save the `client_secret_...json` (`credentials.json`) file to your computer.
5. In VideoTurtle -> **Настройки**, click **«Загрузить credentials.json»** and select the downloaded file. Both `Client ID` and `Client Secret` will populate and save automatically!

### E. Get Your Google Gemini API Key (AI Descriptions)
1. Open [Google AI Studio](https://aistudio.google.com/apikey).
2. Click **Create API key**, copy the key, and paste it into **`Google Gemini API Key`** in **Настройки**.

### F. Get Your Reverse Image Search Key (SerpApi or Google Vision)
- **Option 1 — SerpApi (Recommended, Google Lens engine):**
  1. Sign up at [https://serpapi.com/](https://serpapi.com/) (free tier includes 100 searches/month).
  2. Copy your **Private API Key** from the SerpApi dashboard.
  3. In VideoTurtle -> **Настройки**, select `SerpApi (Google Lens API)` and paste your key.
- **Option 2 — Google Cloud Vision:**
  1. Ensure **Cloud Vision API** is enabled in your Google Cloud project (with billing enabled per Google Cloud policy).
  2. Select `Google Cloud Vision` in **Настройки** and paste your Google Cloud API key.

### G. Test & Connect Google Account
1. Click **«Проверить подключение»** next to each key in **Настройки** to verify green status banners.
2. Click **«Сохранить настройки»**.
3. Back in the main header bar, click **«Подключить Google»**, approve access to Google Docs & Drive files created/opened by the app, and confirm the header pill turns green: **«Google подключен»**.

---

## 3. Step-by-Step Safe Update Guide

Whenever a new release is published on GitHub Releases, VideoTurtle shows a subtle **«Доступно обновление vX.Y.Z»** badge in the top bar.

Because all of your personal data lives exclusively inside the **`data/`** directory (`data/config.json`, `data/tokens.json`, `data/uploads/`)—and release archives intentionally omit `data/`—updating preserves all your API keys and Google login:

### Method A: One-Click Update Script (Recommended)
1. Download the new `VideoTurtle-vX.Y.Z.zip` from GitHub Releases (do not unpack it yet).
2. Close the running VideoTurtle terminal window.
3. Run **`update.bat`** (Windows) or **`update.command`** (macOS/Linux) inside your VideoTurtle folder and drag-and-drop the downloaded `.zip` file into the prompt.
4. The script backs up `data/`, unpacks the new files, restores `data/`, updates dependencies, and finishes. Launch `start.bat` / `start.command` as usual!

### Method B: Manual Folder Extraction
1. Close VideoTurtle.
2. Extract the contents of the new `VideoTurtle-vX.Y.Z.zip` directly over your existing `VideoTurtle` folder, choosing **Replace existing files** when prompted (your `data/` folder will remain untouched).
3. Launch `start.bat` / `start.command`.

---

## 4. Comprehensive Troubleshooting Guide

### 1. Error 403: `Access blocked: App has not completed the Google verification process` (`access_denied`)
- **Cause:** Your Google Cloud OAuth app is in `Testing` mode, and your Gmail address is not listed under **Test users**.
- **Fix:** Open [Google Cloud Console -> OAuth consent screen / Audience](https://console.cloud.google.com/apis/credentials/consent), scroll to **Test users**, click **+ Add Users**, add your Gmail address, click **Save**, and click **«Подключить Google»** again.

### 2. `Redirect URI mismatch` (Error 400: `redirect_uri_mismatch`)
- **Cause:** The redirect URI configured in Google Cloud Console does not match VideoTurtle's local callback URL.
- **Fix:** Open VideoTurtle -> **Настройки**, click **Копировать** next to `Authorized redirect URI` (default: `http://localhost:3000/api/auth/google/callback`), paste that exact URI into your OAuth 2.0 Web Client's **Authorized redirect URIs** in Google Cloud Console, click **Save**, wait ~1 minute, and retry.

### 3. `Token has been expired or revoked` / `invalid_grant`
- **Cause:** Google Cloud projects in `Testing` publishing status automatically expire OAuth refresh tokens after 7 days, or permissions were revoked in your Google Account settings.
- **Fix:** Click the small disconnect icon next to **«Google подключен»** in VideoTurtle's top bar, then click **«Подключить Google»** to sign in again (takes 5 seconds). To avoid 7-day expiry permanently for personal use, you can switch Publishing Status to *In production* on the OAuth Consent Screen (even without submitting for public verification, your own account can click *Advanced -> Go to VideoTurtle (unsafe)* once).

### 4. Port `3000` is Already in Use (`EADDRINUSE`)
- **Cause:** Another instance of VideoTurtle (or another local web tool) is already running on port `3000`.
- **Fix:** Close any previously opened VideoTurtle terminal window. If another program permanently uses port `3000`, change `"port": 3005` in **Настройки** (or `data/config.json`) — remember to also add `http://localhost:3005/api/auth/google/callback` to your Google OAuth Authorized redirect URIs.

### 5. Windows SmartScreen / macOS Gatekeeper `"unidentified developer"` Warning
- **Windows (`Windows protected your PC`):** Click **More info** (`Подробнее`) -> **Run anyway** (`Выполнить в любом случае`). Alternatively, right-click the downloaded `.zip` file *before* extracting -> **Properties** -> check **Unblock** -> **Apply**.
- **macOS (`"start.command" cannot be opened because it is from an unidentified developer`):** Hold **Control** and click `start.command` in Finder -> choose **Open** -> confirm **Open** in the dialog. If macOS still blocks execution, open Terminal in the folder and run:
  ```bash
  chmod +x start.command update.command
  xattr -d com.apple.quarantine start.command update.command 2>/dev/null || true
  ```

### 6. API Quota Exceeded (`429` or `quotaExceeded`)
- **YouTube Data API v3:** Free default quota is 10,000 units/day (resets at midnight Pacific Time). Note that VideoTurtle requires only ~2 units per analyzed video (`videos.list` + `channels.list`), allowing thousands of analyses per day!
- **Gemini API:** Free tier has per-minute rate limits (`15 RPM` on free AI Studio tier). Wait 10–15 seconds and click **«Перегенерировать»**.
- **SerpApi:** Free tier provides 100 searches/month. Check remaining searches via **«Проверить подключение»** in **Настройки** or switch to **Google Cloud Vision**.

### 7. `'node' is not recognized` / `[ОШИБКА] На компьютере не найден Node.js`
- **Cause:** Node.js is not installed, or your computer/terminal was not restarted after installing Node.js.
- **Fix:** Install Node.js LTS (v20+) from [https://nodejs.org/](https://nodejs.org/), close all Explorer/Terminal windows, and launch `start.bat` / `start.command` again.

---

## 5. Development, Testing & Release Packaging

```bash
# Install all dependencies
npm install

# Start frontend (Vite) + backend (tsx watch) in development mode
npm run dev

# Run TypeScript checks across client, server, and tests
npm run typecheck

# Run full automated test suite (Vitest + Supertest + React Testing Library)
npm test

# Build production bundle (dist/client + dist/server)
npm run build

# Package ready-to-run release zip (release/VideoTurtle-v1.0.0.zip)
npm run package:release
```