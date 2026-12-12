import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, RotateCcw, Upload } from "lucide-react";
import { ARENA_CONFIG } from "../config";
import {
  countWords,
  normalizeQuestionKey,
  pad2,
  validateEntryInput,
  type ResolvedQuestion,
} from "../utils/arenaLogic";
import { compressImageFile, compressImageSource } from "../utils/photo";
import { postWithBackoff } from "../utils/submitApi";
import { LiquidGlassSurface } from "./LiquidGlassSurface";
import { DecryptText } from "./ScrambleText";

const DRAFT_STORAGE_KEY = "klar_draft_answer_v1";
const SUBMITTED_IDS_KEY = "klar_submitted_ids_v2";

interface EntryFormPaneProps {
  question: ResolvedQuestion | null;
  onSubmitted: (summary: {
    rollNo: string;
    phone: string;
    treat: string;
    status: "created" | "updated";
  }) => void;
}

export const EntryFormPane: React.FC<EntryFormPaneProps> = ({
  question,
  onSubmitted,
}) => {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [treat, setTreat] = useState<"Snickers" | "KitKat">("Snickers");
  const [answer, setAnswer] = useState(() => {
    try {
      return localStorage.getItem(DRAFT_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [pledge, setPledge] = useState(false);

  const [photoBase64, setPhotoBase64] = useState("");
  const [photoKb, setPhotoKb] = useState<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const [pasteAttempts, setPasteAttempts] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitLabel, setSubmitLabel] = useState("Submit Entry");
  const [feedback, setFeedback] = useState<{
    kind: "error" | "warn" | "success";
    message: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const roundNum = question ? pad2(question.round) : "01";
  const wordCount = countWords(answer);

  useEffect(() => {
    setStartedAt(Date.now());
    setPasteAttempts(0);
    setTabSwitches(0);
  }, [question?.question, question?.round]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setTabSwitches((prev) => prev + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleOpenCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setFeedback({
        kind: "warn",
        message: "Live camera unavailable in this browser. Use Upload Photo instead.",
      });
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setFeedback(null);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Permission denied";
      setFeedback({
        kind: "error",
        message: `Camera unavailable (${msg}). You can upload a clear face photo instead.`,
      });
    }
  };

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    try {
      const compressed = compressImageSource(
        video,
        video.videoWidth,
        video.videoHeight,
        ARENA_CONFIG.PHOTO_MAX_DIMENSION,
        ARENA_CONFIG.PHOTO_JPEG_QUALITY
      );
      setPhotoBase64(compressed.dataUrl);
      setPhotoKb(compressed.kb);
      setFeedback(null);
      stopCamera();
    } catch {
      setFeedback({ kind: "error", message: "Could not capture photo. Try Upload Photo." });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    try {
      const compressed = await compressImageFile(
        file,
        ARENA_CONFIG.PHOTO_MAX_DIMENSION,
        ARENA_CONFIG.PHOTO_JPEG_QUALITY
      );
      setPhotoBase64(compressed.dataUrl);
      setPhotoKb(compressed.kb);
      setFeedback(null);
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Could not process image.",
      });
    }
  };

  const handleRetake = () => {
    stopCamera();
    setPhotoBase64("");
    setPhotoKb(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAnswerChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    setAnswer(next);
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, next);
    } catch {
      // Ignore quota errors
    }
  };

  const handleBlockedPaste = (e: React.ClipboardEvent | React.DragEvent) => {
    e.preventDefault();
    setPasteAttempts((p) => p + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const check = validateEntryInput({
      name,
      rollNo,
      email,
      phone,
      answer,
      photoBase64,
      pledge,
      defaultCountryCode: ARENA_CONFIG.DEFAULT_COUNTRY_CODE,
    });

    if (!check.ok) {
      setFeedback({ kind: "error", message: check.error });
      return;
    }

    if (!ARENA_CONFIG.APPS_SCRIPT_URL) {
      setFeedback({ kind: "error", message: "Submission endpoint is not configured." });
      return;
    }

    const qKey = normalizeQuestionKey(question?.question || "");
    const identityKey = `${qKey}::${check.trimmedName.toLowerCase()}::${check.formattedPhone.slice(-10)}`;

    let wasLocalDup = false;
    try {
      const stored = JSON.parse(localStorage.getItem(SUBMITTED_IDS_KEY) || "{}") as Record<
        string,
        number
      >;
      wasLocalDup = Boolean(stored[identityKey]);
    } catch {
      wasLocalDup = false;
    }

    setIsSubmitting(true);
    setSubmitLabel("Submitting Entry...");

    try {
      const res = await postWithBackoff(
        ARENA_CONFIG.APPS_SCRIPT_URL,
        {
          action: "submit",
          round: question?.round || 1,
          roundId: question?.id || "round-001",
          questionDate: question?.date || new Date().toISOString().slice(0, 10),
          questionText: question?.question || "",
          name: check.trimmedName,
          rollNo: check.normalizedRoll,
          email: check.trimmedEmail,
          phone: check.formattedPhone,
          treat,
          answer: check.trimmedAnswer,
          photoBase64,
          meta: {
            timeSpentSeconds: Math.round((Date.now() - startedAt) / 1000),
            pasteAttempts,
            tabSwitches,
            submittedAt: new Date().toISOString(),
          },
        },
        (attempt, maxRetries) => {
          setSubmitLabel(`High Traffic · Retrying (${attempt}/${maxRetries})...`);
        }
      );

      try {
        const stored = JSON.parse(localStorage.getItem(SUBMITTED_IDS_KEY) || "{}") as Record<
          string,
          number
        >;
        stored[identityKey] = Date.now();
        localStorage.setItem(SUBMITTED_IDS_KEY, JSON.stringify(stored));
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }

      const finalStatus = res.status || (wasLocalDup ? "updated" : "created");

      setName("");
      setRollNo("");
      setEmail("");
      setPhone("");
      setAnswer("");
      setPledge(false);
      handleRetake();
      setFeedback(null);

      onSubmitted({
        rollNo: check.normalizedRoll,
        phone: check.formattedPhone,
        treat,
        status: finalStatus,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      setFeedback({
        kind: "error",
        message: `Submission failed: ${msg}. Your draft is saved locally — retry shortly.`,
      });
    } finally {
      setIsSubmitting(false);
      setSubmitLabel("Submit Entry");
    }
  };

  return (
    <section
      className="pane-cream relative overflow-hidden bg-[#f4f0e6] text-[#18181a]"
      aria-label="Submit Entry"
    >
      {/* Ambient optical fields drifting behind the Butter Cream Liquid Glass card */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="ambient-drift-a absolute -top-28 -right-20 h-[440px] w-[440px] rounded-full blur-[72px]"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.95), rgba(208,234,255,0.48), transparent 72%)",
          }}
        />
        <div
          className="ambient-drift-b absolute -bottom-24 -left-24 h-[380px] w-[380px] rounded-full blur-[72px]"
          style={{
            background:
              "radial-gradient(circle, rgba(200,247,59,0.24), rgba(255,255,255,0.72), transparent 72%)",
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col gap-4 px-5 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-7">
        {/* Clean Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--hairline-cream)] pb-3">
          <div>
            <span className="text-xs font-medium tracking-[0.06em] text-[#18181a]/55">
              <DecryptText text={`Official Entry · Round ${roundNum}`} durationMs={700} />
            </span>
            <h2 className="font-display text-balance mt-0.5 text-[clamp(22px,2.3vw,29px)] font-bold leading-[1.08] tracking-tight text-[#18181a]">
              <DecryptText text="Submit Your Answer" durationMs={720} />
            </h2>
          </div>
          <span className="text-xs font-medium text-[#18181a]/55">
            <DecryptText text="One entry per student per drop" durationMs={720} />
          </span>
        </div>

        {/* Apple Liquid Glass Form Card (Outer Radius: 28px) */}
        <LiquidGlassSurface variant="light" className="rounded-[28px] p-4 sm:p-5">
          <form onSubmit={handleSubmit} noValidate className="relative z-10 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="input-name" className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Full Name" durationMs={680} />
                </label>
                <input
                  id="input-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                  className="liquid-input"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="input-roll" className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Roll Number" durationMs={680} />
                </label>
                <input
                  id="input-roll"
                  name="rollNo"
                  type="text"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="Enter roll number"
                  autoComplete="off"
                  required
                  className="liquid-input font-mono-tabular uppercase tracking-wider"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="input-email" className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Email ID" durationMs={680} />
                </label>
                <input
                  id="input-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu"
                  autoComplete="email"
                  required
                  className="liquid-input"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="input-phone" className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="WhatsApp Number" durationMs={680} />
                </label>
                <input
                  id="input-phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  autoComplete="tel"
                  required
                  className="liquid-input tabular"
                />
              </div>
            </div>

            {/* Morphing Apple Liquid Glass Segmented Selector */}
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Preferred Treat" durationMs={680} />
                </span>
                <span className="text-[11.5px] text-[#18181a]/55">
                  <DecryptText text="Snickers or KitKat guaranteed for winners" durationMs={720} />
                </span>
              </div>

              <div
                className="liquid-glass-rim liquid-segmented-track grid grid-cols-2 gap-1 rounded-full p-1"
                role="radiogroup"
                aria-label="Preferred treat"
              >
                {(["Snickers", "KitKat"] as const).map((option) => {
                  const isActive = treat === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTreat(option)}
                      aria-pressed={isActive}
                      aria-label={option}
                      className="relative z-10 min-h-[40px] cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition-colors"
                    >
                      {isActive && (
                        <motion.span
                          layoutId="treat-liquid-capsule"
                          transition={{
                            type: "spring",
                            stiffness: 440,
                            damping: 32,
                            mass: 0.78,
                          }}
                          className="liquid-segmented-capsule absolute inset-0 -z-10 rounded-full"
                        />
                      )}
                      <span className={isActive ? "text-[#18181a]" : "text-[#18181a]/65"}>
                        <DecryptText text={option} durationMs={650} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Face Identification Photo Capture (Concentric Radius: 18px -> 12px) */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Face Photo" durationMs={680} />
                </span>
                <span className="font-mono-tabular text-[11px] font-medium text-[#18181a]/60">
                  <DecryptText
                    text={photoKb ? `Ready · ${photoKb} KB` : "Clear face required"}
                    durationMs={680}
                  />
                </span>
              </div>

              <div className="grid grid-cols-1 items-center gap-3 rounded-[18px] border border-[#18181a]/10 bg-white/45 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:grid-cols-[96px_1fr]">
                <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-[12px] border border-[#18181a]/10 bg-[#18181a]/[0.04] text-center sm:h-[96px] sm:w-[96px]">
                  {cameraActive && (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  {!cameraActive && photoBase64 && (
                    <img
                      src={photoBase64}
                      alt="Captured face preview"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  {!cameraActive && !photoBase64 && (
                    <div className="flex flex-col items-center gap-1 px-2">
                      <span className="text-[11px] font-semibold tracking-[0.06em] text-[#18181a]/65">
                        <DecryptText text="Face ID" durationMs={680} />
                      </span>
                      <span className="text-[11px] text-[#18181a]/50">
                        <DecryptText text="Clear face photo" durationMs={700} />
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleOpenCamera}
                    aria-label="Open Camera"
                    className="liquid-glass-rim liquid-btn-light inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <DecryptText text="Open Camera" durationMs={680} />
                  </motion.button>

                  {cameraActive && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={handleSnapPhoto}
                      aria-label="Capture"
                      className="liquid-glass-rim lime-glass-cta inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold"
                    >
                      <DecryptText text="Capture" durationMs={650} />
                    </motion.button>
                  )}

                  <label className="liquid-glass-rim liquid-btn-light inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    <DecryptText text="Upload Photo" durationMs={680} />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      aria-label="Upload face photo"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>

                  {(photoBase64 || cameraActive) && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={handleRetake}
                      aria-label="Retake"
                      className="liquid-glass-rim liquid-btn-light inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <DecryptText text="Retake" durationMs={650} />
                    </motion.button>
                  )}
                </div>
              </div>
            </div>

            {/* Anti-AI Solution Textarea */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="input-answer" className="text-xs font-semibold text-[#18181a]/88">
                  <DecryptText text="Your Solution" durationMs={680} />
                </label>
                <span
                  className="font-mono-tabular text-[11px] font-medium text-[#18181a]/60"
                  data-testid="word-counter"
                >
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </span>
              </div>
              <textarea
                id="input-answer"
                name="answer"
                rows={4}
                value={answer}
                onChange={handleAnswerChange}
                onPaste={handleBlockedPaste}
                onDrop={handleBlockedPaste}
                placeholder="Write your original solution here. Copy-paste is disabled."
                required
                className="liquid-input min-h-[96px] resize-y leading-relaxed"
              />
              <span
                className={`text-[11.5px] ${
                  pasteAttempts > 0 ? "font-medium text-red-800" : "text-[#18181a]/55"
                }`}
              >
                {pasteAttempts > 0 ? (
                  `Paste blocked (${pasteAttempts}). Write your original thoughts directly.`
                ) : (
                  <DecryptText
                    text="Paste is disabled. Your draft auto-saves locally while you write."
                    durationMs={740}
                  />
                )}
              </span>
            </div>

            {/* Honor Pledge */}
            <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-snug text-[#18181a]/85">
              <input
                type="checkbox"
                checked={pledge}
                onChange={(e) => setPledge(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#18181a]"
              />
              <span>
                <DecryptText
                  text="I solved this 100% without AI. I understand any AI assistance results in instant disqualification."
                  durationMs={760}
                />
              </span>
            </label>

            {/* Primary Laser Lime Liquid Glass CTA */}
            <motion.button
              type="submit"
              disabled={isSubmitting}
              whileTap={{ scale: 0.985 }}
              aria-label={submitLabel}
              className="liquid-glass-rim lime-glass-cta min-h-[48px] w-full cursor-pointer rounded-full px-6 py-3.5 text-sm font-bold tracking-tight disabled:cursor-not-allowed disabled:opacity-60"
            >
              <DecryptText text={submitLabel} durationMs={680} />
            </motion.button>

            <AnimatePresence>
              {feedback && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  role="status"
                  className={`rounded-2xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                    feedback.kind === "error"
                      ? "border-red-800/30 bg-red-600/10 text-red-900"
                      : feedback.kind === "success"
                        ? "border-[#18181a]/30 bg-[#c8f73b]/35 text-[#18181a]"
                        : "border-[#18181a]/15 bg-[#18181a]/5 text-[#18181a]"
                  }`}
                >
                  {feedback.message}
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </LiquidGlassSurface>
      </div>
    </section>
  );
};
