import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { ARENA_CONFIG } from "./config";
import {
  computeQuestionFingerprint,
  formatCountdown,
  getRoundDeadlineMs,
  mergeHistoryWithActiveQuestion,
  pad2,
  resolveWinnerMap,
  type QuestionDrop,
  type ResolvedQuestion,
  type WinnerRecord,
} from "./utils/arenaLogic";
import { generateEdgeRefractionMap } from "./utils/crystal";
import { fetchWinnersFromSheet } from "./utils/submitApi";
import { TopBar } from "./components/TopBar";
import { ChallengePane } from "./components/ChallengePane";
import { EntryFormPane } from "./components/EntryFormPane";
import { HistoryModal, RulesModal, SubmissionPopup } from "./components/Modals";

import {
  DEFAULT_FALLBACK_HISTORY,
  DEFAULT_FALLBACK_QUESTION,
} from "./fallbackData";

const ACTIVE_FINGERPRINT_KEY = "klar_active_fingerprint_v3";

function getJsonPaths(filename: string): string[] {
  if (typeof document !== "undefined") {
    const hasViteClient = Boolean(document.querySelector('script[src*="@vite/client"]'));
    const hasRawTsxTag = Boolean(document.querySelector('script[src*="/src/main.tsx"]'));
    if (hasRawTsxTag && !hasViteClient) {
      return [`./public/${filename}`, `./${filename}`];
    }
  }
  return [`./${filename}`, `./public/${filename}`];
}

async function fetchJsonFresh<T>(relativePaths: string[]): Promise<T> {
  if (typeof window !== "undefined" && window.location.protocol === "file:") {
    throw new Error("file-protocol");
  }
  const bust = `t=${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  for (const relativePath of relativePaths) {
    try {
      const sep = relativePath.includes("?") ? "&" : "?";
      const res = await fetch(`${relativePath}${sep}${bust}`, {
        cache: "no-store",
      });
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // Try next candidate path
    }
  }
  throw new Error("Unable to fetch JSON from configured paths");
}

export default function App() {
  const [edgeMapHref, setEdgeMapHref] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<ResolvedQuestion | null>(null);
  const [historyItems, setHistoryItems] = useState<ResolvedQuestion[]>([]);
  const [winners, setWinners] = useState<WinnerRecord[]>([]);
  const [showNewDropAlert, setShowNewDropAlert] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [submissionSummary, setSubmissionSummary] = useState<{
    rollNo: string;
    phone: string;
    treat: string;
    status: "created" | "updated";
  } | null>(null);

  const activeFingerprintRef = useRef<string>("");
  const lastWinnerFetchRef = useRef<number>(0);

  // Build liquid glass SDF edge refraction map once on mount
  useEffect(() => {
    setEdgeMapHref(generateEdgeRefractionMap(280, 280, 28, 0.11));
  }, []);

  // Live 1s clock & countdown tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const refreshWinners = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastWinnerFetchRef.current < ARENA_CONFIG.WINNER_CACHE_MS) {
      return;
    }
    lastWinnerFetchRef.current = now;
    const sheetWinners = await fetchWinnersFromSheet(ARENA_CONFIG.APPS_SCRIPT_URL);
    if (sheetWinners.length > 0) {
      setWinners(sheetWinners);
    }
  }, []);

  const syncQuestions = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);

    let remoteQ: QuestionDrop | null = null;
    let remoteHist: QuestionDrop[] = [];

    try {
      [remoteQ, remoteHist] = await Promise.all([
        fetchJsonFresh<QuestionDrop>(getJsonPaths("question.json")),
        fetchJsonFresh<QuestionDrop[]>(getJsonPaths("history.json")).catch(
          () => []
        ),
      ]);
    } catch {
      remoteQ = DEFAULT_FALLBACK_QUESTION;
      remoteHist = DEFAULT_FALLBACK_HISTORY;
    }

    if (remoteQ && remoteQ.question) {
      const merged = mergeHistoryWithActiveQuestion(
        remoteHist,
        remoteQ,
        ARENA_CONFIG.DEFAULT_ROUND_DAYS
      );

      setHistoryItems(merged.history);

      if (merged.active) {
        const nextFp = computeQuestionFingerprint(merged.active);
        let prevStoredFp = "";
        try {
          prevStoredFp = localStorage.getItem(ACTIVE_FINGERPRINT_KEY) || "";
        } catch {
          prevStoredFp = "";
        }

        const changedLive =
          Boolean(activeFingerprintRef.current) && activeFingerprintRef.current !== nextFp;
        const changedSinceLastVisit = Boolean(prevStoredFp) && prevStoredFp !== nextFp;

        if (!activeFingerprintRef.current || changedLive) {
          activeFingerprintRef.current = nextFp;
          try {
            localStorage.setItem(ACTIVE_FINGERPRINT_KEY, nextFp);
          } catch {
            // Ignore
          }
          setActiveQuestion(merged.active);

          if (changedLive || changedSinceLastVisit) {
            setShowNewDropAlert(true);
            window.setTimeout(() => setShowNewDropAlert(false), 9000);
          }
        }
      }
    }

    if (manual) {
      window.setTimeout(() => setIsRefreshing(false), 350);
    }
  }, []);

  // Initial load, periodic polling, and immediate tab-focus re-sync
  useEffect(() => {
    void syncQuestions(false);
    void refreshWinners(true);

    const pollId = window.setInterval(() => {
      void syncQuestions(false);
    }, ARENA_CONFIG.QUESTION_POLL_MS);

    const handleFocus = () => {
      void syncQuestions(false);
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(pollId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [syncQuestions, refreshWinners]);

  const handleOpenHistory = () => {
    setHistoryOpen(true);
    void refreshWinners(true);
  };

  const winnerMap = useMemo(() => resolveWinnerMap(winners), [winners]);

  const { liveDate, liveClock } = useMemo(() => {
    const now = new Date(nowMs);
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    return {
      liveDate: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} · ${days[now.getDay()]}`,
      liveClock: `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`,
    };
  }, [nowMs]);

  const countdown = useMemo(() => {
    const deadlineMs = getRoundDeadlineMs(
      activeQuestion,
      nowMs,
      ARENA_CONFIG.DEFAULT_ROUND_DAYS
    );
    return formatCountdown(deadlineMs, nowMs);
  }, [activeQuestion, nowMs]);

  return (
    <MotionConfig reducedMotion="user">
      {/* Subtle SVG Liquid Glass Edge Refraction Filter */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          <filter
            id="apple-liquid-edge"
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
            colorInterpolationFilters="sRGB"
            primitiveUnits="objectBoundingBox"
          >
            {edgeMapHref && (
              <feImage
                href={edgeMapHref}
                x="0"
                y="0"
                width="1"
                height="1"
                preserveAspectRatio="none"
                result="dispMap"
              />
            )}
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              scale="0.035"
              xChannelSelector="R"
              yChannelSelector="G"
              result="refracted"
            />
          </filter>
        </defs>
      </svg>

      <TopBar
        liveDate={liveDate}
        liveClock={liveClock}
        historyCount={historyItems.length}
        onOpenHistory={handleOpenHistory}
        onOpenRules={() => setRulesOpen(true)}
      />

      <main className="grid min-h-[calc(100vh-65px)] grid-cols-1 lg:grid-cols-2">
        <ChallengePane
          question={activeQuestion}
          countdownLabel={countdown.label}
          isClosed={countdown.isClosed}
          showNewDropAlert={showNewDropAlert}
          isRefreshing={isRefreshing}
          onRefreshDrop={() => void syncQuestions(true)}
        />

        <EntryFormPane
          question={activeQuestion}
          onSubmitted={(summary) => setSubmissionSummary(summary)}
        />
      </main>

      <HistoryModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        historyItems={historyItems}
        activeQuestion={activeQuestion}
        winnerMap={winnerMap}
      />

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      <SubmissionPopup
        summary={submissionSummary}
        onClose={() => setSubmissionSummary(null)}
      />
    </MotionConfig>
  );
}
