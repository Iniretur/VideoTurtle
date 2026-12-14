# 🐢 VideoTurtle

> **Documentation Languages:** **English** · [Русский](./README.ru.md) · [Українська](./README.uk.md)

**VideoTurtle** is a local, Human-in-the-Loop Content Research & Compilation Web Application built for YouTube content researchers. It runs in a **Docker Desktop container** with a persistent `videoturtle_data` volume and uses **only 100% free-forever services**.

---

## ⚡ Quick Start (2 Steps Only!)

You do **not** need to install Node.js, edit `.env`, or manually download archives on every update:

1. Install and start **[Docker Desktop](https://www.docker.com/products/docker-desktop/)**.
2. Go to **[GitHub Releases](https://github.com/Iniretur/VideoTurtle/releases)** and download **just `start.bat`** (Windows) or **`start.command`** (macOS/Linux) — or the full `.zip` archive.
3. Put `start.bat` in any folder and double-click it.

> 💡 **What happens automatically:** `start.bat` checks GitHub Releases for the latest version, downloads and unpacks it if needed, starts the container with the persistent `videoturtle_data` Docker volume (your keys, search history, theme, and Google login **never reset**), and opens `http://localhost:3000`.

---

## 📖 Daily Workflow & Features

<details>
<summary><strong>1. Three Search Modes & Automatic URL Timecode Extraction</strong></summary>

- **By Video URL:** Paste any YouTube, Shorts, TikTok, or Instagram link. Embedded timestamps (`?t=765`, `&t=12m45s`) automatically populate the timecode field.
- **Search by Screenshots (1–4 photos):** Upload 1–4 angles of a product without needing a video URL.
- **Search by Product Name:** Enter a product name directly to generate its description and trace official sources.

</details>

<details>
<summary><strong>2. Multi-Angle Frame Grid (1–4 Slots) & Clean Frame Capture</strong></summary>

- Open the embedded preview player at the URL timecode or load a local MP4/WebM video file and scrub to any frame.
- Click **Capture Frame** (`Сделать скриншот кадра`) to extract a clean raw frame without player UI overlays.
- Upload 1–4 angles via drag-and-drop, file picker, or `Ctrl+V`, and select 1 or 2 screenshots for export to Google Docs.

</details>

<details>
<summary><strong>3. Multi-Platform Origin Search & Free AI Descriptions</strong></summary>

- Searches **YouTube, Instagram, Facebook, TikTok, and Web** with match confidence percentages and 1-click **Google Lens / Bing Visual Search / Yandex Images** links.
- Generates concise `<= 2 sentence` descriptions using **Google Gemini Free Tier** (`gemini-3.5-flash-lite`), **Local Ollama** (container + basic UI on port `3001`), or the **Built-in zero-key template**.

</details>

---

## 🔑 Customization, API Keys & Troubleshooting

<details>
<summary><strong>Appearance: Dark Theme, Frog Mascot & Russian/Ukrainian UI</strong></summary>

In **Settings → 0. Appearance & Language**, you can switch at any time:
- **Theme:** Light / Dark
- **Mascot:** Turtles / Frogs (replaces all turtles across the header and update banner with frogs!)
- **Language:** Russian (`Русский`) / Ukrainian (`Українська`)

</details>

<details>
<summary><strong>Free API Setup (Google Cloud, Gemini, OAuth credentials.json)</strong></summary>

1. **Google Cloud (`console.cloud.google.com`):** Enable **YouTube Data API v3**, **Google Docs API**, **Google Drive API**, and (optional) **Custom Search API**. Create an API key for YouTube / Custom Search.
2. **OAuth Consent Screen:** Choose *External* and **add your Gmail to Test users** (prevents Error 403). Create a *Web application* OAuth Client ID with redirect URI `http://localhost:3000/api/auth/google/callback`, download JSON, and upload via **«Загрузить credentials.json»** in Settings.
3. **Google Gemini (`aistudio.google.com/apikey`):** Create a free API key (no credit card required).
4. **Brave Search API (optional, free 2,000 req/month):** Create a free token at `api.search.brave.com` and paste it in Settings to search Instagram, TikTok, Facebook, Vimeo, Kickstarter, and brand websites simultaneously with YouTube.
5. **Google Custom Search JSON API (optional, free 100 req/day):**
   - In `console.cloud.google.com`, open **APIs & Services → Library**, search for **Custom Search API**, and click **Enable**. Create an API key under **Credentials** (or reuse your YouTube API key from the same project if unrestricted / allowed for Custom Search API).
   - Open `programmablesearchengine.google.com/controlpanel/all`, click **Add**, enter a name, select **Search the entire web** under *What to search?*, and click **Create**.
   - Click **Customize**, copy the **Search engine ID (`cx`)** from the *Basic* section, and paste both API Key and `cx` in Settings.

</details>

<details>
<summary><strong>YouTube IFrame API + HTML Canvas Frame Capture</strong></summary>

- Use the **Play / Pause** and `-5s / -1s / +1s / +5s` controls below the embedded player (powered by **YouTube IFrame API**) to pause at the exact frame.
- Click **«Скриншот на Canvas (YT API)»** to pause via YouTube IFrame API, capture the player region onto an HTML `<canvas>` element in the browser (Chrome/Edge/Firefox on `http://localhost:3000` will prompt to share the current tab), and save it to the 4-slot grid.
- Or click **«Сделать скриншот кадра»** to extract a clean raw frame server-side (`yt-dlp` + `ffmpeg`) without player UI overlays.

</details>

<details>
<summary><strong>Local Ollama Container + Basic UI on Port 3001</strong></summary>

Run **`start-ollama.bat`** (or `start.bat --ollama`) to start `videoturtle` (`3000`), `ollama` (`11434`), and `ollama-ui` (**port `3001`**). Open `http://localhost:3001` to pull models like `qwen2.5:3b` and select **Local Ollama** in Settings.

</details>

<details>
<summary><strong>In-App Background Updates & Troubleshooting</strong></summary>

- **In-App Updates:** When a new release is detected, an animated turtle (or frog) crawls in from the edge of the screen with a flag, showing Russian release notes, a **Download Update** button, and an **Install** button.
- **Error 403 (`Access blocked`):** Add your Gmail to **Test users** on the OAuth Consent Screen.
- **Stop Container:** Click **«Остановить» / «Зупинити»** in the header or run `stop.bat`.

</details>