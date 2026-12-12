import { ARENA_CONFIG } from "../config";
import type { WinnerRecord } from "./arenaLogic";

export interface SubmissionPayload {
  action: "submit";
  round: number;
  roundId: string;
  questionDate: string;
  questionText: string;
  name: string;
  rollNo: string;
  email: string;
  phone: string;
  treat: string;
  answer: string;
  photoBase64: string;
  meta: {
    timeSpentSeconds: number;
    pasteAttempts: number;
    tabSwitches: number;
    submittedAt: string;
  };
}

export interface SubmissionResponse {
  ok: boolean;
  status?: "created" | "updated" | null;
  error?: string;
}

function probeBackendReady(url: string, timeoutMs = 6000): Promise<boolean> {
  return new Promise((resolve) => {
    const cbName = `__klarProbe_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement("script");
    let settled = false;

    const cleanup = () => {
      try {
        delete (window as unknown as Record<string, unknown>)[cbName];
      } catch {
        (window as unknown as Record<string, unknown>)[cbName] = undefined;
      }
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(false);
    }, timeoutMs);

    (window as unknown as Record<string, unknown>)[cbName] = (data: { ok?: boolean }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(Boolean(data && data.ok));
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(false);
    };

    const sep = url.includes("?") ? "&" : "?";
    script.src = `${url}${sep}callback=${cbName}&t=${Date.now()}`;
    document.head.appendChild(script);
  });
}

export async function postWithBackoff(
  url: string,
  payload: SubmissionPayload,
  onRetry?: (attempt: number, maxRetries: number) => void
): Promise<SubmissionResponse> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You appear to be offline. Reconnect and try again.");
  }

  const maxRetries = ARENA_CONFIG.MAX_SUBMIT_RETRIES || 3;
  const baseDelay = ARENA_CONFIG.BASE_RETRY_DELAY_MS || 1200;
  const jsonBody = JSON.stringify(payload);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 20000) : null;

    try {
      const response = await fetch(url, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: jsonBody,
        signal: controller ? controller.signal : undefined,
      });

      if (timeoutId) clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const rawText = await response.text();
      let data: SubmissionResponse;
      try {
        data = JSON.parse(rawText) as SubmissionResponse;
      } catch {
        throw new Error(
          "Backend did not return JSON. Ensure Code.gs is saved and deployed as a Web App."
        );
      }

      if (!data || data.ok === false) {
        const rejectErr = new Error((data && data.error) || "Submission rejected") as Error & {
          noRetry?: boolean;
        };
        rejectErr.noRetry = true;
        throw rejectErr;
      }

      return data;
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      const typedErr = err as Error & { noRetry?: boolean };
      if (typedErr.noRetry) throw typedErr;

      const isTransportErr = typedErr.name === "TypeError" || typedErr.name === "AbortError";
      if (isTransportErr) {
        const backendLive = await probeBackendReady(url);
        if (backendLive) {
          await fetch(url, {
            method: "POST",
            mode: "no-cors",
            credentials: "omit",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: jsonBody,
          });
          return { ok: true, status: null };
        }
        if (attempt === maxRetries) {
          throw new Error(
            "Cannot reach Google Apps Script. Make sure apps-script/Code.gs is pasted, saved, and deployed (New version, Access: Anyone)."
          );
        }
      } else if (attempt === maxRetries) {
        throw typedErr;
      }

      if (onRetry) onRetry(attempt + 1, maxRetries);
      const jitter = Math.floor(Math.random() * 750);
      const waitMs = baseDelay * Math.pow(2, attempt) + jitter;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  throw new Error("Submission failed after retries.");
}

export async function fetchWinnersFromSheet(url: string): Promise<WinnerRecord[]> {
  if (!url) return [];
  try {
    const res = await fetch(url, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "getWinners" }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; winners?: WinnerRecord[] };
    if (data && data.ok && Array.isArray(data.winners)) {
      return data.winners;
    }
  } catch {
    // Gracefully return empty if Apps Script hasn't been redeployed with getWinners yet
  }
  return [];
}
