import type { QuestionDrop } from "./utils/arenaLogic";

// Synced from public/question.json and public/history.json for file:// offline viewing
export const DEFAULT_FALLBACK_QUESTION: QuestionDrop = {
  round: 2,
  id: "round-002",
  date: "2026-12-11",
  days: 4,
  category: "Hostel Logic · Creative Proof",
  reward: "Snickers or KitKat",
  question:
    "YOUR HOSTEL WATER COOLER DISPENSES LUKEWARM WATER ONLY BETWEEN 1:00 AM AND 3:00 AM EVEN THOUGH ITS COMPRESSOR HUMS LOUDER THAN USUAL. USING ONLY EVERYDAY DORM ITEMS AND ZERO TOOLS, DESIGN A 3-STEP TEST TO PROVE WHETHER IT IS A STUCK THERMOSTAT, A CLOGGED FILTER, OR SOMEONE SECRETLY REFILLING IT WITH HOT KETTLE WATER.",
};

export const DEFAULT_FALLBACK_HISTORY: QuestionDrop[] = [
  {
    round: 1,
    id: "round-001",
    date: "2026-12-07",
    days: 4,
    category: "Hostel Logic · Creative Proof",
    reward: "Snickers or KitKat",
    question:
      "AT 2:14 AM THE HOSTEL CORRIDOR LIGHT FLICKERS IN MORSE ONLY WHEN NOBODY IS WALKING. DESIGN A ZERO-COST EXPERIMENT USING ONLY DORM ROOM ITEMS TO PROVE WHETHER IT IS THE WIRING OR THE WIND, AND EXPLAIN YOUR LOGIC IN UNDER 120 WORDS.",
    archivedAt: "2026-12-11T00:00:00+05:30",
  },
  {
    round: 2,
    id: "round-002",
    date: "2026-12-11",
    days: 4,
    category: "Hostel Logic · Creative Proof",
    reward: "Snickers or KitKat",
    question:
      "YOUR HOSTEL WATER COOLER DISPENSES LUKEWARM WATER ONLY BETWEEN 1:00 AM AND 3:00 AM EVEN THOUGH ITS COMPRESSOR HUMS LOUDER THAN USUAL. USING ONLY EVERYDAY DORM ITEMS AND ZERO TOOLS, DESIGN A 3-STEP TEST TO PROVE WHETHER IT IS A STUCK THERMOSTAT, A CLOGGED FILTER, OR SOMEONE SECRETLY REFILLING IT WITH HOT KETTLE WATER.",
    archivedAt: "2026-12-11T23:21:44.787Z",
  },
];
