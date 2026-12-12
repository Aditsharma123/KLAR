# KLAR // Hostel Drop — GitHub Pages + Google Sheets Arena

A zero-admin, static **GitHub Pages** challenge website for hostel students. Every 3–4 days, one new question drops with a real-time **Scramble Decode** cipher reveal, **Clear Crystal** optical glass UI, **Performance Gym** palette (`#18181A`, `#F4F0E6`, `#C8F73B`), live clock/countdown, automatic question history archiving, and load-resilient Google Sheets logging.

## Architecture Overview
- **Static Hosting (`GitHub Pages`)**: Serves `index.html`, `styles.css`, `crystal.js`, `cipher.js`, `app.js`, `config.js`, `question.json`, and `history.json` over Fastly CDN — handles hundreds of concurrent visitors effortlessly.
- **Load-Resilient Submissions**:
  - Compresses student face photos client-side via `<canvas>` (`<= 480px` JPEG, ~30–45 KB).
  - Uploads the photo to Google Drive *before* acquiring Google Apps Script's `LockService` (lock held only ~50ms for `setValues`).
  - Retries bursts automatically with exponential backoff + random jitter while saving drafts locally in `localStorage`.
- **Single-Sheet Layout (`apps-script/Code.gs`)**:
  - Row 1: `DATE` banner with current drop date, round ID, and question prompt.
  - Row 2: Headers (`Date / Timestamp`, `Name`, `Roll No`, `Email ID`, `Phone Number (WhatsApp)`, `Face Photo Link`, `Answer`, `Preferred Treat`, `WhatsApp Confirmation`, `Fair-Play Signals`).
  - Includes a clickable `=HYPERLINK("https://wa.me/...")` formula column so you can confirm entries or announce Snickers/KitKat winners on WhatsApp in one click.

---

## Setup Guide (5 Minutes)

### 1. Connect Google Sheets & Apps Script
1. Create a new Google Sheet (keep just the single default tab).
2. Open **Extensions → Apps Script**.
3. Replace the default code with [`apps-script/Code.gs`](./apps-script/Code.gs) and save.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
5. Authorize the Google Drive & Sheets permissions when prompted, then copy the `/exec` Web App URL.
6. Paste that URL into [`config.js`](./config.js) (`APPS_SCRIPT_URL`).

### 2. Deploy on GitHub Pages
1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages** and deploy from branch `main` (root `/`).
3. Ensure **Settings → Actions → General → Workflow permissions** is set to **Read and write permissions** so `.github/workflows/sync-history.yml` can automatically grow `history.json`.

### 3. Drop a New Question (Every 3–4 Days)
Edit [`question.json`](./question.json) directly on GitHub (update `round`, `id`, `date`, `deadline`, and `question`):
- `.github/workflows/sync-history.yml` automatically detects the new question and appends it to [`history.json`](./history.json).
- Any open browser tab polling `question.json` detects the change live, triggers the Scramble Decode cipher, resets round entry locks, and adds the question to the **HISTORY** modal.
- Locally, you can also run `node scripts/sync-history.mjs` after editing `question.json`.
