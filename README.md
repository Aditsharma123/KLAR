# KLAR — Hostel Drop

A zero-admin, GitHub Pages-ready hostel challenge arena with Apple Liquid Glass optics, Scramble Decode cipher reveal, client-side face photo compression, and load-resilient Google Sheets logging.

---

## 1. How to Drop a New Question (Every 3–4 Days)

Edit `public/question.json` directly on GitHub (or locally) and push:

```json
{
  "round": 3,
  "id": "round-003",
  "date": "2026-12-15",
  "days": 4,
  "category": "Hostel Logic · Creative Proof",
  "reward": "Snickers or KitKat",
  "question": "YOUR NEW HOSTEL CHALLENGE PROMPT HERE."
}
```

- If you omit `"round"` or `"id"`, the app automatically increments from the highest round in `public/history.json`.
- `.github/workflows/sync-history.yml` automatically appends new prompts into `public/history.json` (you can also run `node scripts/sync-history.mjs` locally).
- Open browser tabs poll `question.json` with cache-busting (`cache: "no-store"`) every 15 seconds and on tab focus, triggering the Scramble Decode reveal live.

---

## 2. How to Mark Winners (Zero `winners.json` Required)

`winners.json` has been **completely eliminated**. Winners are marked directly inside your **single Google Sheet** (`Submissions`):

### Option A — Row 1 Quick Winner Selector (Current Question)
1. In **Row 1**, type the winning student's **Roll No** (or Full Name) into cell **`J1`**.
2. Tick the **Row 1 Checkbox** in cell **`K1`**.
3. The site automatically resolves that student's name and verified Drive face photo for the active round in `C1`!
*(When the next round arrives, `Code.gs` automatically carries your Row 1 selection down onto that student's row before resetting `J1`/`K1` for the new question.)*

### Option B — Per-Row Winner Checkbox (Any Question, Any Round)
1. Every student entry in **Row 3+** gets an automatic **Checkbox** in **Column K (`Winner`)** alongside their **Round** in **Column J (`Round`)**.
2. Tick the **Column K checkbox** on any student's row to mark them as the winner for that specific question/round.
3. They appear immediately inside the **Question History** modal with their name, treat, and face photo.

---

## 3. Google Apps Script Setup

1. Create a Google Sheet (single tab only).
2. Open **Extensions → Apps Script** and paste [`apps-script/Code.gs`](./apps-script/Code.gs).
3. Click **Deploy → New deployment → Web app** (**Execute as**: `Me`, **Who has access**: `Anyone`).
4. Paste your `/exec` URL into `src/config.ts` (`APPS_SCRIPT_URL`).

## 4. Build, GitHub Pages & Local Opening

### Option 1 — GitHub Actions (Recommended)
1. Push this repo to GitHub (`main` branch).
2. In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions** (`.github/workflows/deploy-pages.yml` builds and publishes `dist/` automatically).

### Option 2 — Deploy from Branch `main` (`/ root`) or Open Downloaded `index.html`
1. Run `npm run build` once before pushing (this updates `public/standalone/klar.js` and `public/standalone/klar.css`).
2. Either set **Settings → Pages → Source** to **Deploy from a branch (`main` / `/ (root)`)**, OR download the folder and open `index.html` (or `dist/index.html`) directly in your browser — it automatically loads the standalone classic bundle with no blank white page.
