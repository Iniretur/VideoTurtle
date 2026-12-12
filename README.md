# 🐢 VideoTurtle

> **Русская документация (Russian Guide):** [README.ru.md](./README.ru.md)

**VideoTurtle** is a local, Human-in-the-Loop Content Research & Compilation Web Application built for YouTube content researchers. It runs inside a **single Docker Desktop container** (with automatic Node.js fallback) and uses **only 100% free-forever services and built-in tools**—no paid APIs or credit-card-gated subscriptions.

---

## Key Highlights

- **Docker Desktop Ready (Zero Dependency Hell):** Double-click `start.bat` (Windows) or `start.command` (macOS) to automatically build and start the container via `docker compose up -d --build`. All your settings and OAuth tokens stay safely in `./data/`.
- **100% Free-Forever Architecture:**
  - **Built-in Free Origin Finder:** Extracts creator/brand URLs from video descriptions, searches official YouTube channels via free YouTube Data API v3, queries open web directories, and provides 1-click free Google Lens / Yandex Images / TinEye links. No SerpApi or paid Cloud Vision required.
  - **Free AI Descriptions:** Uses **Google Gemini Free Tier** (`aistudio.google.com`, no credit card), **Local Ollama** (100% offline), or a **Built-in zero-key Russian template generator** as an automatic fallback.
- **Non-Blocking Setup with In-App Instructions:** The app works out of the box even before configuring keys. Unconfigured modules simply show `"не настроено"` with **step-by-step instructions built right into the UI** (you don't need to open this README each time!).
- **100% Russian User Interface:** Clean, minimalist workspace with exact Google Docs export (`Heading 3` -> `<= 2 sentences` -> link + optional `- ориг` -> `credit:` -> subscribers -> resized image `<= 450pt`) and 1-click **"Копировать текст"** fallback.

---

## 1. Quick Installation (Windows / macOS)

1. Install **Docker Desktop** ([https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)) and make sure it is running. *(Alternatively, Node.js 20+ works too.)*
2. Download `VideoTurtle-vX.Y.Z.zip` from **GitHub Releases** and extract it to a folder (e.g. `Documents\VideoTurtle`).
3. Double-click **`start.bat`** (Windows) or **`start.command`** (macOS/Linux).
4. Your browser opens `http://localhost:3000`. Use **`stop.bat`** (or `docker compose down`) to stop the container.

---

## 2. Configuration (Inside the App UI)

All setup instructions are embedded directly inside **«Настройки»** in the app:
- **YouTube Data API v3** (Free, optional — enables subscriber counts & channel search).
- **Google Gemini API** (Free at `aistudio.google.com/apikey`) or **Local Ollama** or **Built-in Template**.
- **Google Docs OAuth 2.0** (Free, optional — upload `credentials.json` in **«Настройки»**; remember to add your Gmail to **Test users** on the OAuth Consent Screen to avoid Error 403).

---

## 3. Safe Updates & Troubleshooting

- **Updating:** Stop VideoTurtle (`stop.bat`), run `update.bat` / `update.command` (or extract the new `.zip` over your folder), and run `start.bat` again. Your `data/` folder (`config.json`, `tokens.json`) is excluded from release archives and preserved.
- **Troubleshooting:** Full solutions for Error 403 (`Test users`), `redirect_uri_mismatch`, expired 7-day test tokens, SmartScreen/Gatekeeper warnings, and port conflicts are available directly in the in-app **«Справка»** modal.