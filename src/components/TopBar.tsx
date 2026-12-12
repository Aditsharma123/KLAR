import React from "react";
import { motion } from "motion/react";
import { pad2 } from "../utils/arenaLogic";
import { DecryptText } from "./ScrambleText";

interface TopBarProps {
  liveDate: string;
  liveClock: string;
  historyCount: number;
  onOpenHistory: () => void;
  onOpenRules: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  liveDate,
  liveClock,
  historyCount,
  onOpenHistory,
  onOpenRules,
}) => {
  return (
    <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline-dark)] bg-[#18181a]/80 px-4 py-2.5 backdrop-blur-2xl backdrop-saturate-180 md:flex-nowrap md:gap-8 md:px-7 md:py-3">
      {/* Zone 1: Single text element wordmark */}
      <span
        className="font-display shrink-0 whitespace-nowrap text-sm font-bold tracking-[0.24em] text-[#f4f0e6]"
        aria-label="KLAR"
      >
        <DecryptText text="KLAR" durationMs={680} />
      </span>

      {/* Zone 2: Clean unboxed live date & clock telemetry */}
      <div
        className="order-3 flex w-full items-center justify-between gap-3 border-t border-[var(--hairline-dark)] pt-1.5 text-xs md:order-none md:w-auto md:justify-center md:border-t-0 md:pt-0"
        aria-live="polite"
      >
        <span className="font-mono-tabular whitespace-nowrap text-[11px] font-medium tracking-[0.12em] text-[#f4f0e6]/70">
          {liveDate}
        </span>
        <span aria-hidden="true" className="hidden text-[#f4f0e6]/30 sm:inline">
          ·
        </span>
        <span className="font-mono-tabular whitespace-nowrap text-[11px] font-semibold tracking-[0.14em] text-white">
          {liveClock}
        </span>
        <span aria-hidden="true" className="hidden text-[#f4f0e6]/30 sm:inline">
          ·
        </span>
        <span className="hidden whitespace-nowrap text-[11px] font-medium tracking-[0.06em] text-[#f4f0e6]/65 sm:inline">
          <DecryptText text="Hostel Drop" durationMs={680} />
        </span>
      </div>

      {/* Zone 3: Interactive glass controls */}
      <nav className="flex shrink-0 items-center gap-2.5" aria-label="Primary navigation">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onOpenHistory}
          aria-haspopup="dialog"
          aria-label={`History ${pad2(historyCount)}`}
          className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold tracking-tight"
        >
          <DecryptText text="History" durationMs={680} />
          <span className="font-mono-tabular text-[11px] text-[#c8f73b]">
            <DecryptText text={pad2(historyCount)} durationMs={680} />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onOpenRules}
          aria-haspopup="dialog"
          aria-label="Rules"
          className="liquid-glass-rim liquid-btn-dark inline-flex min-h-[40px] cursor-pointer items-center whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold tracking-tight"
        >
          <DecryptText text="Rules" durationMs={680} />
        </motion.button>
      </nav>
    </header>
  );
};
