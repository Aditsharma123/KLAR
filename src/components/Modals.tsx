import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpDown, X } from "lucide-react";
import { pad2, type ResolvedQuestion, type WinnerRecord } from "../utils/arenaLogic";
import { LiquidGlassSurface } from "./LiquidGlassSurface";
import { DecryptText } from "./ScrambleText";

interface HistoryModalProps {
  open: boolean;
  onClose: () => void;
  historyItems: ResolvedQuestion[];
  activeQuestion: ResolvedQuestion | null;
  winnerMap: Map<number, WinnerRecord[]>;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  open,
  onClose,
  historyItems,
  activeQuestion,
  winnerMap,
}) => {
  const [newestFirst, setNewestFirst] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const ordered = newestFirst ? [...historyItems].reverse() : historyItems;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0f]/65 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.97, y: 8, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-3xl"
          >
            <LiquidGlassSurface
              variant="dark"
              className="flex max-h-[86vh] flex-col overflow-hidden rounded-[28px]"
            >
              <div className="relative z-10 flex items-center justify-between gap-3 border-b border-[var(--hairline-dark)] px-6 py-5">
                <div>
                  <span className="text-xs font-medium text-[#f4f0e6]/55">
                    <DecryptText text="Archive · Since Day 01" durationMs={680} />
                  </span>
                  <h2
                    id="history-modal-title"
                    className="font-display mt-0.5 text-xl font-bold tracking-tight text-[#f4f0e6]"
                  >
                    <DecryptText text="Question History" durationMs={680} />
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setNewestFirst((prev) => !prev)}
                    aria-label={newestFirst ? "Newest First" : "Day 1 First"}
                    className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <DecryptText
                      text={newestFirst ? "Newest First" : "Day 1 First"}
                      durationMs={640}
                    />
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={onClose}
                    aria-label="Close history"
                    className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <X className="h-3.5 w-3.5" />
                    <DecryptText text="Close" durationMs={640} />
                  </motion.button>
                </div>
              </div>

              <div className="relative z-10 flex flex-col gap-3 overflow-y-auto px-6 py-5">
                {ordered.length === 0 ? (
                  <p className="text-sm text-[#f4f0e6]/65">
                    <DecryptText text="No archived questions yet." durationMs={680} />
                  </p>
                ) : (
                  ordered.map((item, idx) => {
                    const isActive =
                      activeQuestion &&
                      activeQuestion.question.trim().toUpperCase() ===
                        item.question.trim().toUpperCase();
                    const winners = winnerMap.get(item.round) || [];

                    return (
                      <motion.article
                        key={`${item.id}-${item.round}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.04, 0.24) }}
                        className={`flex flex-col gap-3 rounded-2xl border p-4.5 ${
                          isActive
                            ? "border-[#c8f73b]/45 bg-[#c8f73b]/[0.06]"
                            : "border-white/10 bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono-tabular text-[#f4f0e6]/65">
                            <DecryptText
                              text={`Round ${pad2(item.round)} · ${item.date} · ${item.category}`}
                              durationMs={680}
                            />
                          </span>
                          <span
                            className={`font-medium ${
                              isActive ? "text-[#c8f73b]" : "text-[#f4f0e6]/55"
                            }`}
                          >
                            <DecryptText
                              text={isActive ? "Active Drop" : item.reward}
                              durationMs={680}
                            />
                          </span>
                        </div>

                        <p className="font-mono-tabular m-0 text-[13px] leading-relaxed text-white">
                          <DecryptText text={item.question} durationMs={720} />
                        </p>

                        {winners.length > 0 && (
                          <div className="flex flex-col gap-2 pt-1">
                            {winners.map((winner, wIdx) => (
                              <div
                                key={`${winner.name}-${wIdx}`}
                                className="flex items-center gap-3 rounded-xl border border-[#c8f73b]/30 bg-[#c8f73b]/[0.08] px-3.5 py-2.5"
                              >
                                {winner.photoUrl ? (
                                  <img
                                    src={winner.photoUrl}
                                    alt={`${winner.name} face photo`}
                                    referrerPolicy="no-referrer"
                                    className="h-11 w-11 shrink-0 rounded-xl border border-white/25 bg-white/10 object-cover"
                                  />
                                ) : (
                                  <div className="font-mono-tabular flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-xs font-bold text-[#c8f73b]">
                                    {winner.name.slice(0, 2).toUpperCase()}
                                  </div>
                                )}

                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[11px] font-medium text-[#c8f73b]">
                                    <DecryptText
                                      text={`Round Winner${winner.treat ? ` · ${winner.treat}` : ""}`}
                                      durationMs={680}
                                    />
                                  </span>
                                  <span className="text-sm font-semibold text-white">
                                    <DecryptText
                                      text={`${winner.name}${winner.rollNo ? ` (${winner.rollNo})` : ""}`}
                                      durationMs={680}
                                    />
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.article>
                    );
                  })
                )}
              </div>
            </LiquidGlassSurface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const rules = [
    {
      num: "01",
      title: "Cadence",
      body: "A new question drops every 3–4 days (at least once every week). The live countdown tracks the active window.",
    },
    {
      num: "02",
      title: "Zero AI",
      body: "Using ChatGPT, Claude, Gemini, or any AI tool is strictly banned and results in instant disqualification.",
    },
    {
      num: "03",
      title: "Guaranteed Reward",
      body: "Winners with perfect accuracy and genuine creativity are 100% guaranteed either a KitKat or a Snickers, with extra rewards scaling as weekly entries grow.",
    },
    {
      num: "04",
      title: "Verification",
      body: "One valid entry per Roll Number per round, verified with a clear face photo and WhatsApp confirmation.",
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rules-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0f]/65 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.97, y: 8, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-lg"
          >
            <LiquidGlassSurface
              variant="dark"
              className="flex flex-col gap-4 overflow-hidden rounded-[28px] p-6"
            >
              <div className="relative z-10 flex items-center justify-between gap-3 border-b border-[var(--hairline-dark)] pb-4">
                <div>
                  <span className="text-xs font-medium text-[#f4f0e6]/55">
                    <DecryptText text="Hostel Drop Protocol" durationMs={680} />
                  </span>
                  <h2
                    id="rules-modal-title"
                    className="font-display mt-0.5 text-xl font-bold tracking-tight text-[#f4f0e6]"
                  >
                    <DecryptText text="Rules & Rewards" durationMs={680} />
                  </h2>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={onClose}
                  aria-label="Close rules"
                  className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold"
                >
                  <X className="h-3.5 w-3.5" />
                  <DecryptText text="Close" durationMs={640} />
                </motion.button>
              </div>

              <div className="relative z-10 flex flex-col gap-2.5">
                {rules.map((r) => (
                  <div
                    key={r.num}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5"
                  >
                    <span className="font-mono-tabular text-xs font-semibold text-[#c8f73b]">
                      <DecryptText text={`${r.num}. ${r.title}`} durationMs={680} />
                    </span>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#f4f0e6]/75">
                      <DecryptText text={r.body} durationMs={720} />
                    </p>
                  </div>
                ))}
              </div>
            </LiquidGlassSurface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface SubmissionPopupProps {
  summary: {
    rollNo: string;
    phone: string;
    treat: string;
    status: "created" | "updated";
  } | null;
  onClose: () => void;
}

export const SubmissionPopup: React.FC<SubmissionPopupProps> = ({
  summary,
  onClose,
}) => {
  useEffect(() => {
    if (!summary) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [summary, onClose]);

  return (
    <AnimatePresence>
      {summary && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="popup-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0f]/65 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.96, y: 8, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-lg"
          >
            <LiquidGlassSurface
              variant="dark"
              className="flex flex-col gap-4 overflow-hidden rounded-[28px] p-6"
            >
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#c8f73b]">
                  <DecryptText
                    text={summary.status === "updated" ? "Answer Replaced" : "Submitted Answer"}
                    durationMs={680}
                  />
                </span>
                <span className="font-mono-tabular text-[#f4f0e6]/65">
                  <DecryptText text={`Roll ${summary.rollNo}`} durationMs={680} />
                </span>
              </div>

              <div className="relative z-10">
                <h2
                  id="popup-title"
                  className="font-display text-2xl font-bold tracking-tight text-[#f4f0e6]"
                >
                  <DecryptText
                    text={
                      summary.status === "updated"
                        ? "Existing Entry Replaced"
                        : "Submission Received"
                    }
                    durationMs={680}
                  />
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#f4f0e6]/72">
                  <DecryptText
                    text={
                      summary.status === "updated"
                        ? `Your previous entry for this round has been replaced with your updated answer. Confirmation remains linked to WhatsApp (+${summary.phone}).`
                        : `Your fresh answer and face photo have been recorded. Watch WhatsApp (+${summary.phone}) for confirmation.`
                    }
                    durationMs={720}
                  />
                </p>
              </div>

              <div className="relative z-10 flex flex-col gap-2.5 rounded-2xl border border-white/12 bg-white/[0.05] p-4 text-[13.5px] leading-relaxed text-[#f4f0e6]/85">
                <p className="m-0">
                  <DecryptText
                    text={`Your selected preference (${summary.treat}) is noted, though the final treat may vary depending on our budget at that time.`}
                    durationMs={720}
                  />
                </p>
                <p className="m-0 rounded-xl border border-[#c8f73b]/35 bg-[#c8f73b]/10 px-3.5 py-2.5 text-[#f4f0e6]">
                  <DecryptText
                    text="100% guaranteed: if your answer wins, you will receive either a KitKat or a Snickers."
                    durationMs={720}
                  />
                </p>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={onClose}
                aria-label="Got It"
                className="liquid-glass-rim lime-glass-cta relative z-10 min-h-[46px] w-full cursor-pointer rounded-full px-6 py-3 text-sm font-bold"
              >
                <DecryptText text="Got It" durationMs={650} />
              </motion.button>
            </LiquidGlassSurface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
