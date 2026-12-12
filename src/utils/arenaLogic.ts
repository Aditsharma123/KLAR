export interface QuestionDrop {
  round?: number;
  id?: string;
  date?: string;
  days?: number;
  deadline?: string;
  category?: string;
  reward?: string;
  question: string;
  archivedAt?: string;
}

export interface ResolvedQuestion {
  round: number;
  id: string;
  date: string;
  days: number;
  deadline?: string;
  category: string;
  reward: string;
  question: string;
  archivedAt?: string;
}

export interface WinnerRecord {
  round: number;
  questionDate?: string;
  questionText?: string;
  name: string;
  rollNo?: string;
  treat?: string;
  photoUrl?: string;
}

export interface EntryValidationInput {
  name: string;
  rollNo: string;
  email: string;
  phone: string;
  answer: string;
  photoBase64: string;
  pledge: boolean;
  defaultCountryCode?: string;
}

export type ValidationResult =
  | {
      ok: true;
      formattedPhone: string;
      normalizedRoll: string;
      trimmedName: string;
      trimmedEmail: string;
      trimmedAnswer: string;
    }
  | { ok: false; error: string };

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function normalizeQuestionKey(text: string | undefined | null): string {
  return String(text || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function cleanCategoryLabel(category: string | undefined | null): string {
  const raw = String(category || "Hostel Drop").trim();
  if (!raw) return "Hostel Drop";
  return raw
    .replace(/\s*\/\/\s*/g, " · ")
    .split(" · ")
    .map((part) => {
      const clean = part.trim();
      if (!clean) return "";
      if (clean === clean.toUpperCase()) {
        return clean
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
      }
      return clean;
    })
    .filter(Boolean)
    .join(" · ");
}

export function computeQuestionFingerprint(q: Partial<QuestionDrop> | null | undefined): string {
  if (!q || !q.question) return "";
  return [
    String(q.round || ""),
    String(q.id || "").trim(),
    String(q.date || "").trim(),
    String(q.deadline || "").trim(),
    String(q.days || ""),
    normalizeQuestionKey(q.category),
    normalizeQuestionKey(q.question),
  ].join("::");
}

export function mergeHistoryWithActiveQuestion(
  remoteHistory: QuestionDrop[],
  activeQ: QuestionDrop | null,
  defaultDays = 4
): { active: ResolvedQuestion | null; history: ResolvedQuestion[] } {
  const map = new Map<string, ResolvedQuestion>();
  let maxRound = 0;

  const ingest = (item: QuestionDrop | null | undefined, isExplicitActive = false) => {
    if (!item || !item.question || !item.question.trim()) return;
    const key = normalizeQuestionKey(item.question);
    const existing = map.get(key);
    const explicitRound = Number(item.round) || 0;

    if (explicitRound > maxRound) {
      maxRound = explicitRound;
    }

    if (!existing) {
      const assignedRound = explicitRound || maxRound + 1;
      if (assignedRound > maxRound) maxRound = assignedRound;
      map.set(key, {
        round: assignedRound,
        id: item.id?.trim() || `round-${String(assignedRound).padStart(3, "0")}`,
        date: item.date?.trim() || new Date().toISOString().slice(0, 10),
        days: Number(item.days) || defaultDays,
        deadline: item.deadline?.trim() || undefined,
        category: cleanCategoryLabel(item.category),
        reward: item.reward?.trim() || "Snickers or KitKat",
        question: item.question.trim(),
        archivedAt: item.archivedAt,
      });
    } else if (isExplicitActive) {
      // Allow live question.json metadata (date, category, deadline, reward) to override stale archive values
      const nextRound = explicitRound || existing.round;
      if (nextRound > maxRound) maxRound = nextRound;
      map.set(key, {
        ...existing,
        round: nextRound,
        id: item.id?.trim() || existing.id,
        date: item.date?.trim() || existing.date,
        days: Number(item.days) || existing.days,
        deadline: item.deadline?.trim() || existing.deadline,
        category: item.category ? cleanCategoryLabel(item.category) : existing.category,
        reward: item.reward?.trim() || existing.reward,
        question: item.question.trim(),
      });
    }
  };

  (Array.isArray(remoteHistory) ? remoteHistory : []).forEach((item) => ingest(item, false));
  if (activeQ && activeQ.question) {
    ingest(activeQ, true);
  }

  const history = Array.from(map.values()).sort((a, b) => a.round - b.round);
  const activeKey = activeQ ? normalizeQuestionKey(activeQ.question) : "";
  const active = activeKey ? map.get(activeKey) || null : history[history.length - 1] || null;

  return { active, history };
}

export function getRoundDeadlineMs(
  q: Partial<ResolvedQuestion> | null | undefined,
  fallbackFirstSeenMs = Date.now(),
  defaultDays = 4
): number | null {
  if (!q) return null;
  if (q.deadline) {
    const explicit = Date.parse(q.deadline);
    if (!Number.isNaN(explicit)) return explicit;
  }
  const daysMs = (Number(q.days) || defaultDays) * 86400000;
  if (q.date) {
    const startMs = Date.parse(`${q.date}T00:00:00`);
    if (!Number.isNaN(startMs)) return startMs + daysMs;
  }
  return fallbackFirstSeenMs + daysMs;
}

export function formatCountdown(
  deadlineMs: number | null,
  nowMs: number
): { label: string; isClosed: boolean } {
  if (!deadlineMs) return { label: "4D Window", isClosed: false };
  const diff = deadlineMs - nowMs;
  if (diff <= 0) {
    return { label: "Window Closed", isClosed: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    label: `${pad2(d)}d ${pad2(h)}h ${pad2(m)}m ${pad2(s)}s`,
    isClosed: false,
  };
}

export function formatWhatsappPhone(rawPhone: string, defaultCountryCode = "91"): string {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `${defaultCountryCode}${digits}`;
  return digits;
}

export function validateEntryInput(input: EntryValidationInput): ValidationResult {
  const trimmedName = String(input.name || "").trim();
  const normalizedRoll = String(input.rollNo || "")
    .trim()
    .toUpperCase();
  const trimmedEmail = String(input.email || "").trim();
  const rawDigits = String(input.phone || "").replace(/\D/g, "");
  const trimmedAnswer = String(input.answer || "").trim();

  if (!trimmedName || !normalizedRoll || !trimmedEmail || !trimmedAnswer) {
    return {
      ok: false,
      error: "Please fill in your Name, Roll Number, Email ID, and Solution.",
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { ok: false, error: "Please enter a valid Email ID." };
  }
  if (rawDigits.length < 10 || rawDigits.length > 15) {
    return {
      ok: false,
      error: "Enter a valid 10–15 digit WhatsApp phone number.",
    };
  }
  if (!input.photoBase64) {
    return {
      ok: false,
      error: "A clear face photo is required before submitting.",
    };
  }
  if (!input.pledge) {
    return {
      ok: false,
      error: "Please confirm the zero-AI honor pledge.",
    };
  }

  return {
    ok: true,
    formattedPhone: formatWhatsappPhone(rawDigits, input.defaultCountryCode || "91"),
    normalizedRoll,
    trimmedName,
    trimmedEmail,
    trimmedAnswer,
  };
}

export function countWords(text: string): number {
  const trimmed = String(text || "").trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function resolveWinnerMap(winners: WinnerRecord[]): Map<number, WinnerRecord[]> {
  const map = new Map<number, WinnerRecord[]>();
  (Array.isArray(winners) ? winners : []).forEach((w) => {
    const r = Number(w.round) || 0;
    if (!r || !w.name || !w.name.trim()) return;
    const list = map.get(r) || [];
    const dedupKey = `${w.name.trim().toLowerCase()}::${String(w.rollNo || "").trim().toUpperCase()}`;
    const exists = list.some(
      (item) =>
        `${item.name.trim().toLowerCase()}::${String(item.rollNo || "").trim().toUpperCase()}` ===
        dedupKey
    );
    if (!exists) {
      list.push({
        ...w,
        round: r,
        name: w.name.trim(),
      });
    }
    map.set(r, list);
  });
  return map;
}
