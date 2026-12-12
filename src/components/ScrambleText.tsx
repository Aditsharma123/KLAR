import React, { useEffect, useMemo, useRef, useState } from "react";

const CIPHER_GLYPHS = ["&", "%", "/", "#", "1", "@", "0"];
const FRAME_INTERVAL_MS = 1000 / 30; // 30fps matching original cipher.js

interface ScrambleTextProps {
  text: string;
  durationMs?: number;
  className?: string;
}

/**
 * Original Scramble Decode Cipher Engine for the main challenge prompt:
 * - 30fps glyph randomization using &, %, /, #, 1, @, 0
 * - Unresolved glyphs tinted #D4F838, locking left-to-right into #FFFFFF over ~780ms
 * - Re-triggers cleanly on question update or viewport re-entry
 */
export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  durationMs = 780,
  className = "",
}) => {
  const target = useMemo(() => String(text || "").toUpperCase(), [text]);
  const [lockedCount, setLockedCount] = useState<number>(0);
  const [frameTick, setFrameTick] = useState<number>(0);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const hostRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let firstRun = true;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (firstRun) {
              firstRun = false;
              return;
            }
            setReplayNonce((n) => n + 1);
          }
        });
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!target) {
      setLockedCount(0);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const nonSpaceTotal = Array.from(target).filter((c) => !/\s/.test(c)).length;
    if (prefersReduced || nonSpaceTotal === 0) {
      setLockedCount(nonSpaceTotal);
      return;
    }

    setLockedCount(0);
    const startTime = performance.now();

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const nextLocked = Math.floor(progress * nonSpaceTotal);

      setLockedCount(nextLocked);
      setFrameTick((t) => t + 1);

      if (progress >= 1) {
        window.clearInterval(timer);
      }
    }, FRAME_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [target, durationMs, replayNonce]);

  const tokens = useMemo(() => target.split(/(\s+)/), [target]);
  let nonSpaceIndex = 0;

  return (
    <span ref={hostRef} className={className} data-testid="cipher-question">
      {tokens.map((token, tIdx) => {
        if (/^\s+$/.test(token)) {
          return <React.Fragment key={`sp-${tIdx}`}>{token}</React.Fragment>;
        }
        return (
          <span key={`wd-${tIdx}`} className="inline-block whitespace-nowrap">
            {Array.from(token).map((ch, cIdx) => {
              const myIdx = nonSpaceIndex++;
              const isLocked = myIdx < lockedCount;
              const glyph = isLocked
                ? ch
                : CIPHER_GLYPHS[(myIdx * 7 + frameTick * 3) % CIPHER_GLYPHS.length];
              return (
                <span
                  key={`ch-${tIdx}-${cIdx}`}
                  className={`cipher-glyph ${isLocked ? "locked" : "scrambling"}`}
                >
                  {glyph}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};

interface DecryptTextProps {
  text: string;
  durationMs?: number;
  className?: string;
}

/**
 * Inline Scramble Decoder matching original ScrambleDecoder.decodeAll():
 * - Runs on mount and whenever `text` updates (never caching stale __origText)
 * - Randomizes unresolved characters at 30fps with &, %, /, #, 1, @, 0
 * - Applies `.cipher-inline-scrambling` tint while resolving left-to-right
 */
export const DecryptText: React.FC<DecryptTextProps> = ({
  text,
  durationMs = 700,
  className = "",
}) => {
  const target = String(text ?? "");
  const [rendered, setRendered] = useState<string>(target);
  const [isScrambling, setIsScrambling] = useState<boolean>(false);

  // Match original cipher.js 0-140ms organic jitter per text node
  const jitterRef = useRef<number>(Math.floor(Math.random() * 140));

  useEffect(() => {
    if (!target.trim()) {
      setRendered(target);
      setIsScrambling(false);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setRendered(target);
      setIsScrambling(false);
      return;
    }

    const chars = Array.from(target);
    const nonSpaceIndices: number[] = [];
    for (let i = 0; i < chars.length; i++) {
      if (!/\s/.test(chars[i])) nonSpaceIndices.push(i);
    }

    if (nonSpaceIndices.length === 0) {
      setRendered(target);
      setIsScrambling(false);
      return;
    }

    const totalDuration = durationMs + jitterRef.current;
    const startTime = performance.now();
    setIsScrambling(true);

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(elapsed / totalDuration, 1);
      const lockedCount = Math.floor(progress * nonSpaceIndices.length);

      if (progress >= 1) {
        window.clearInterval(timer);
        setRendered(target);
        setIsScrambling(false);
        return;
      }

      const out = chars.slice();
      for (let k = lockedCount; k < nonSpaceIndices.length; k++) {
        out[nonSpaceIndices[k]] =
          CIPHER_GLYPHS[Math.floor(Math.random() * CIPHER_GLYPHS.length)];
      }
      setRendered(out.join(""));
    }, FRAME_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [target, durationMs]);

  return (
    <span
      className={`${isScrambling ? "cipher-inline-scrambling" : ""} ${className}`.trim()}
    >
      {rendered}
    </span>
  );
};
