import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshCw } from "lucide-react";
import { pad2, type ResolvedQuestion } from "../utils/arenaLogic";
import { DecryptText, ScrambleText } from "./ScrambleText";
import { LiquidGlassSurface } from "./LiquidGlassSurface";

interface ChallengePaneProps {
  question: ResolvedQuestion | null;
  countdownLabel: string;
  isClosed: boolean;
  showNewDropAlert: boolean;
  isRefreshing: boolean;
  onRefreshDrop: () => void;
}

export const ChallengePane: React.FC<ChallengePaneProps> = ({
  question,
  countdownLabel,
  isClosed,
  showNewDropAlert,
  isRefreshing,
  onRefreshDrop,
}) => {
  const roundNum = question ? pad2(question.round) : "01";
  const dropDate = question?.date || "2026-12-11";
  const category = question?.category || "Hostel Logic · Creative Proof";
  const reward = question?.reward || "Snickers or KitKat";
  const promptText = question?.question || "Loading prompt...";

  return (
    <section
      className="relative overflow-hidden border-b border-[var(--hairline-dark)] bg-[#18181a] lg:border-r lg:border-b-0"
      aria-label="Active Challenge"
    >
      {/* Ambient optical fields drifting behind glass */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="ambient-drift-a absolute -top-28 -right-24 h-96 w-96 rounded-full opacity-20 blur-[85px]"
          style={{
            background: "radial-gradient(circle, rgba(210, 238, 255, 0.85), transparent 72%)",
          }}
        />
        <div
          className="ambient-drift-b absolute -bottom-24 -left-20 h-80 w-80 rounded-full opacity-18 blur-[80px]"
          style={{
            background: "radial-gradient(circle, rgba(200, 247, 59, 0.5), transparent 72%)",
          }}
        />
      </div>

      <div className="relative z-10 flex h-full flex-col justify-between gap-5 px-5 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-7">
        {/* Telemetry Strip */}
        <LiquidGlassSurface
          variant="dark"
          className="grid grid-cols-1 overflow-hidden rounded-2xl sm:grid-cols-[0.75fr_1.2fr_1.05fr]"
        >
          <div className="relative z-10 flex flex-col gap-0.5 border-b border-[var(--hairline-dark)] px-4 py-3 sm:border-r sm:border-b-0">
            <span className="text-[11px] font-medium tracking-[0.06em] text-[#f4f0e6]/60">
              <DecryptText text="Round" durationMs={700} />
            </span>
            <span
              className="font-display tabular text-base font-semibold tracking-tight text-[#f4f0e6]"
              data-testid="round-label"
            >
              <DecryptText text={roundNum} durationMs={700} />
            </span>
          </div>

          <div className="relative z-10 flex flex-col gap-0.5 border-b border-[var(--hairline-dark)] px-4 py-3 sm:border-r sm:border-b-0">
            <span className="text-[11px] font-medium tracking-[0.06em] text-[#f4f0e6]/60">
              <DecryptText text="Closes In" durationMs={700} />
            </span>
            <span
              className={`font-mono-tabular text-sm font-semibold tracking-tight ${
                isClosed ? "text-amber-300" : "text-[#f4f0e6]"
              }`}
              data-testid="countdown-timer"
            >
              {countdownLabel}
            </span>
          </div>

          <div className="relative z-10 flex flex-col gap-0.5 px-4 py-3">
            <span className="text-[11px] font-medium tracking-[0.06em] text-[#f4f0e6]/60">
              <DecryptText text="Guaranteed Reward" durationMs={700} />
            </span>
            <span className="font-display text-sm font-semibold tracking-tight text-[#f4f0e6]">
              <DecryptText text={reward} durationMs={720} />
            </span>
          </div>
        </LiquidGlassSurface>

        {/* Live Question Update Notice */}
        <AnimatePresence>
          {showNewDropAlert && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#c8f73b]/35 bg-[#c8f73b]/10 px-4 py-2.5 backdrop-blur-xl"
            >
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#f4f0e6]">
                <span className="font-semibold text-[#c8f73b]">
                  <DecryptText text="New Drop" durationMs={650} />
                </span>
                <span aria-hidden="true" className="text-[#f4f0e6]/40">
                  ·
                </span>
                <span>
                  <DecryptText text="Question updated live" durationMs={680} />
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Deep Matte Black Scramble Decode Stage */}
        <LiquidGlassSurface
          variant="dark"
          className="flex flex-col gap-5 rounded-[24px] bg-[#0d0d0f]/92 p-5 sm:p-7"
        >
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#f4f0e6]/65">
              <DecryptText text={category} durationMs={720} />
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                <DecryptText text={`Drop ${dropDate}`} durationMs={720} />
              </span>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={onRefreshDrop}
              aria-label="Check for new question"
              title="Check for new question"
              className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-[#f4f0e6]/85"
            >
              <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
              <DecryptText text="Sync Drop" durationMs={680} />
            </motion.button>
          </div>

          <h1 className="font-mono-tabular relative z-10 m-0 min-h-[112px] text-[clamp(16px,1.75vw,21px)] font-bold leading-[1.5] tracking-[0.015em] break-words text-white">
            <ScrambleText text={promptText} durationMs={780} />
          </h1>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline-dark)] pt-3.5 text-xs">
            <span className="font-medium text-[#d4f838]/90">
              <DecryptText text="Zero AI permitted · Instant disqualification" durationMs={740} />
            </span>
            <span className="text-[#f4f0e6]/55">
              <DecryptText text="Original hostel work only" durationMs={740} />
            </span>
          </div>
        </LiquidGlassSurface>

        {/* Editorial Challenge Protocol Grid */}
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium tracking-[0.06em] text-[#f4f0e6]/55">
            <DecryptText text="Challenge Protocol" durationMs={700} />
          </span>
          <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[var(--hairline-dark)] bg-[#0d0d0f]/50 sm:grid-cols-2">
            <div className="flex flex-col gap-1 border-b border-[var(--hairline-dark)] px-4 py-3.5 sm:border-r">
              <span className="text-[11px] font-medium text-[#f4f0e6]/55">
                <DecryptText text="Cadence" durationMs={700} />
              </span>
              <span className="text-[13px] font-medium text-[#f4f0e6]">
                <DecryptText text="Every 3–4 days (weekly max)" durationMs={740} />
              </span>
            </div>
            <div className="flex flex-col gap-1 border-b border-[var(--hairline-dark)] px-4 py-3.5">
              <span className="text-[11px] font-medium text-[#f4f0e6]/55">
                <DecryptText text="Judging" durationMs={700} />
              </span>
              <span className="text-[13px] font-medium text-[#f4f0e6]">
                <DecryptText text="Perfect accuracy + real creativity" durationMs={740} />
              </span>
            </div>
            <div className="flex flex-col gap-1 border-b border-[var(--hairline-dark)] px-4 py-3.5 sm:border-r sm:border-b-0">
              <span className="text-[11px] font-medium text-[#f4f0e6]/55">
                <DecryptText text="Verification" durationMs={700} />
              </span>
              <span className="text-[13px] font-medium text-[#f4f0e6]">
                <DecryptText text="Clear face photo + WhatsApp notice" durationMs={740} />
              </span>
            </div>
            <div className="flex flex-col gap-1 px-4 py-3.5">
              <span className="text-[11px] font-medium text-[#f4f0e6]/55">
                <DecryptText text="Rewards" durationMs={700} />
              </span>
              <span className="text-[13px] font-medium text-[#f4f0e6]">
                <DecryptText text="Snickers or KitKat · Scaling weekly" durationMs={740} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
