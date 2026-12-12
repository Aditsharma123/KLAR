import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanCategoryLabel,
  computeQuestionFingerprint,
  countWords,
  formatCountdown,
  getRoundDeadlineMs,
  mergeHistoryWithActiveQuestion,
  normalizeQuestionKey,
  resolveWinnerMap,
  validateEntryInput,
} from "./arenaLogic";

test("normalizeQuestionKey collapses whitespace and uppercases", () => {
  assert.equal(normalizeQuestionKey("  hello   world \n"), "HELLO WORLD");
});

test("cleanCategoryLabel formats legacy // categories into clean separators", () => {
  assert.equal(
    cleanCategoryLabel("HOSTEL LOGIC // CREATIVE PROOF"),
    "Hostel Logic · Creative Proof"
  );
});

test("computeQuestionFingerprint detects edits to question, date, or category", () => {
  const base = computeQuestionFingerprint({
    date: "2026-12-11",
    category: "Hostel Logic",
    question: "First prompt",
  });
  const editedText = computeQuestionFingerprint({
    date: "2026-12-11",
    category: "Hostel Logic",
    question: "Updated prompt",
  });
  const editedDate = computeQuestionFingerprint({
    date: "2026-12-12",
    category: "Hostel Logic",
    question: "First prompt",
  });
  assert.notEqual(base, editedText);
  assert.notEqual(base, editedDate);
});

test("mergeHistoryWithActiveQuestion auto-assigns next round when active question omits round", () => {
  const history = [
    { round: 1, id: "round-001", date: "2026-12-07", question: "Old question one" },
  ];
  const active = { date: "2026-12-11", question: "Brand new question two" };
  const merged = mergeHistoryWithActiveQuestion(history, active, 4);

  assert.equal(merged.history.length, 2);
  assert.equal(merged.active?.round, 2);
  assert.equal(merged.active?.id, "round-002");
  assert.equal(merged.active?.question, "Brand new question two");
});

test("mergeHistoryWithActiveQuestion updates existing round metadata without duplicating", () => {
  const history = [
    { round: 1, date: "2026-12-07", question: "Same question" },
  ];
  const active = {
    round: 1,
    date: "2026-12-08",
    category: "LIFE LOGIC // NEW",
    question: "Same question",
  };
  const merged = mergeHistoryWithActiveQuestion(history, active, 4);

  assert.equal(merged.history.length, 1);
  assert.equal(merged.active?.date, "2026-12-08");
  assert.equal(merged.active?.category, "Life Logic · New");
});

test("getRoundDeadlineMs and formatCountdown compute 4-day window accurately", () => {
  const q = { round: 2, date: "2026-12-11", days: 4, question: "Test" };
  const deadline = getRoundDeadlineMs(q, 0, 4);
  const start = Date.parse("2026-12-11T00:00:00");
  assert.equal(deadline, start + 4 * 86400000);

  const mid = formatCountdown(deadline, start + 86400000 + 3661000);
  assert.equal(mid.isClosed, false);
  assert.equal(mid.label, "02d 22h 58m 59s");

  const expired = formatCountdown(deadline, start + 5 * 86400000);
  assert.equal(expired.isClosed, true);
  assert.equal(expired.label, "Window Closed");
});

test("validateEntryInput enforces required fields, email, 10-15 digit phone, photo, and pledge", () => {
  const missingPhoto = validateEntryInput({
    name: "Aarav Sharma",
    rollNo: "23bcs042",
    email: "aarav@hostel.edu",
    phone: "9876543210",
    answer: "My original dorm proof",
    photoBase64: "",
    pledge: true,
  });
  assert.equal(missingPhoto.ok, false);

  const valid = validateEntryInput({
    name: "Aarav Sharma",
    rollNo: "23bcs042",
    email: "aarav@hostel.edu",
    phone: "98765 43210",
    answer: "My original dorm proof",
    photoBase64: "data:image/jpeg;base64,abc",
    pledge: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.normalizedRoll, "23BCS042");
    assert.equal(valid.formattedPhone, "919876543210");
  }
});

test("countWords counts whitespace-separated words", () => {
  assert.equal(countWords(""), 0);
  assert.equal(countWords("  one   two\nthree "), 3);
});

test("resolveWinnerMap groups and deduplicates sheet winners by round", () => {
  const map = resolveWinnerMap([
    { round: 1, name: "Rohan Verma", rollNo: "23BCS010", treat: "Snickers" },
    { round: 1, name: "Rohan Verma", rollNo: "23BCS010", treat: "Snickers" },
    { round: 2, name: "Meera Nair", rollNo: "23BCS077", treat: "KitKat" },
  ]);
  assert.equal(map.get(1)?.length, 1);
  assert.equal(map.get(2)?.[0]?.name, "Meera Nair");
});
