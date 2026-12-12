import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const questionPath = path.join(root, "public", "question.json");
const historyPath = path.join(root, "public", "history.json");
const fallbackPath = path.join(root, "src", "fallbackData.ts");

const questionRaw = fs.readFileSync(questionPath, "utf8");
const active = JSON.parse(questionRaw);
const history = fs.existsSync(historyPath)
  ? JSON.parse(fs.readFileSync(historyPath, "utf8"))
  : [];

const norm = (s) => String(s || "").trim().replace(/\s+/g, " ").toUpperCase();
const activeKey = norm(active.question);

if (!activeKey) {
  console.log("No active question text found.");
  process.exit(0);
}

const maxRound = history.reduce((m, item) => Math.max(m, Number(item.round) || 0), 0);
const existingIdx = history.findIndex((item) => norm(item.question) === activeKey);

if (existingIdx === -1) {
  const nextRound = Number(active.round) || maxRound + 1;
  history.push({
    round: nextRound,
    id: active.id || `round-${String(nextRound).padStart(3, "0")}`,
    date: active.date || new Date().toISOString().slice(0, 10),
    days: Number(active.days) || 4,
    category: active.category || "Hostel Logic · Creative Proof",
    reward: active.reward || "Snickers or KitKat",
    question: active.question.trim(),
    archivedAt: new Date().toISOString(),
  });
  history.sort((a, b) => (a.round || 0) - (b.round || 0));
  fs.writeFileSync(historyPath, JSON.stringify(history, null, 2) + "\n");
  console.log(`Archived Round ${nextRound} into public/history.json`);
} else {
  console.log("Active question is already archived in public/history.json");
}

const fallbackContent = `import type { QuestionDrop } from "./utils/arenaLogic";

// Synced from public/question.json and public/history.json for file:// offline viewing
export const DEFAULT_FALLBACK_QUESTION: QuestionDrop = ${JSON.stringify(active, null, 2)};

export const DEFAULT_FALLBACK_HISTORY: QuestionDrop[] = ${JSON.stringify(history, null, 2)};
`;
fs.writeFileSync(fallbackPath, fallbackContent);
console.log("Synced src/fallbackData.ts");
