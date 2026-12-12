(function initHostelArena() {
  "use strict";

  const CFG = window.ARENA_CONFIG || {};
  const FALLBACK = window.__KLAR_FALLBACK__ || {};
  const FOUR_DAYS_MS = (CFG.DEFAULT_ROUND_DAYS || 4) * 86400000;

  const STORAGE_KEYS = {
    ACTIVE_Q_KEY: "klar_active_q_key_v2",
    QUESTION_MEMORY: "klar_question_memory_v2",
    SEEN_HISTORY: "klar_seen_history_v2",
    DRAFT_ANSWER: "klar_draft_answer_v1",
    SUBMITTED_IDENTITIES: "klar_submitted_ids_v2"
  };

  const state = {
    currentQuestion: null,
    activeQKey: "",
    historyItems: [],
    winnersConfig: [],
    resolvedWinners: new Map(),
    historyNewestFirst: true,
    decoder: null,
    selectedTreat: "Snickers",
    compressedPhotoBase64: "",
    cameraStream: null,
    startedAt: Date.now(),
    pasteAttempts: 0,
    tabSwitches: 0
  };

  const el = {
    liveDate: document.getElementById("live-date"),
    liveClock: document.getElementById("live-clock"),
    syncStatus: document.getElementById("sync-status"),
    roundLabel: document.getElementById("round-label"),
    countdownTimer: document.getElementById("countdown-timer"),
    rewardLabel: document.getElementById("reward-label"),
    dropAlert: document.getElementById("drop-alert"),
    questionCategory: document.getElementById("question-category"),
    questionDateTag: document.getElementById("question-date-tag"),
    cipherQuestion: document.getElementById("cipher-question"),
    formRoundBadge: document.getElementById("form-round-badge"),

    historyCount: document.getElementById("history-count"),
    btnHistory: document.getElementById("btn-history"),
    btnRules: document.getElementById("btn-rules"),
    historyModal: document.getElementById("history-modal"),
    historyList: document.getElementById("history-list"),
    btnSortHistory: document.getElementById("btn-sort-history"),
    btnCloseHistory: document.getElementById("btn-close-history"),
    rulesModal: document.getElementById("rules-modal"),
    btnCloseRules: document.getElementById("btn-close-rules"),

    submissionPopup: document.getElementById("submission-popup"),
    popupTitle: document.getElementById("popup-title"),
    popupStatusBadge: document.getElementById("popup-status-badge"),
    popupRollTag: document.getElementById("popup-roll-tag"),
    popupWhatsappLine: document.getElementById("popup-whatsapp-line"),
    popupSelectedTreat: document.getElementById("popup-selected-treat"),
    btnClosePopup: document.getElementById("btn-close-popup"),

    form: document.getElementById("entry-form"),
    inputName: document.getElementById("input-name"),
    inputRoll: document.getElementById("input-roll"),
    inputEmail: document.getElementById("input-email"),
    inputPhone: document.getElementById("input-phone"),
    inputAnswer: document.getElementById("input-answer"),
    inputPledge: document.getElementById("input-pledge"),
    wordCounter: document.getElementById("word-counter"),
    pasteWarning: document.getElementById("paste-warning"),
    treatOptions: document.querySelectorAll(".segmented-btn"),

    cameraStream: document.getElementById("camera-stream"),
    photoPreview: document.getElementById("photo-preview"),
    photoPlaceholder: document.getElementById("photo-placeholder"),
    photoSizeLabel: document.getElementById("photo-size-label"),
    btnOpenCamera: document.getElementById("btn-open-camera"),
    btnSnapPhoto: document.getElementById("btn-snap-photo"),
    btnRetakePhoto: document.getElementById("btn-retake-photo"),
    inputPhotoFile: document.getElementById("input-photo-file"),

    btnSubmit: document.getElementById("btn-submit"),
    btnSubmitText: document.getElementById("btn-submit-text"),
    submitFeedback: document.getElementById("submit-feedback")
  };

  /* ===========================
     HELPERS & NORMALIZATION
     =========================== */
  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function normalizeQuestionKey(text) {
    return String(text || "").trim().replace(/\s+/g, " ").toUpperCase();
  }

  function normalizeName(name) {
    return String(name || "").trim().replace(/\s+/g, " ").toLowerCase();
  }

  function normalizePhone10(phone) {
    return String(phone || "").replace(/\D/g, "").slice(-10);
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  /* ===========================
     1. LIVE CLOCK & 4-DAY PRESET TIMER
     =========================== */
  function getDeadlineMs(qObj) {
    if (!qObj) return null;
    if (qObj.deadline) {
      const explicit = Date.parse(qObj.deadline);
      if (!Number.isNaN(explicit)) return explicit;
    }
    const daysMs = (Number(qObj.days) || CFG.DEFAULT_ROUND_DAYS || 4) * 86400000;
    if (qObj.date) {
      // Treat YYYY-MM-DD as start of that date in local time + 4 days preset
      const startMs = Date.parse(`${qObj.date}T00:00:00`);
      if (!Number.isNaN(startMs)) return startMs + daysMs;
    }
    const memory = readJsonStorage(STORAGE_KEYS.QUESTION_MEMORY, {});
    const qKey = normalizeQuestionKey(qObj.question);
    const firstSeen = memory[qKey] && memory[qKey].firstSeenAt ? memory[qKey].firstSeenAt : Date.now();
    return firstSeen + daysMs;
  }

  function updateClockAndCountdown() {
    const now = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} · ${days[now.getDay()]}`;
    const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;

    if (el.liveDate) el.liveDate.textContent = dateStr;
    if (el.liveClock) el.liveClock.textContent = timeStr;

    if (!el.countdownTimer || !state.currentQuestion) return;

    const deadlineMs = getDeadlineMs(state.currentQuestion);
    if (!deadlineMs) {
      el.countdownTimer.textContent = "4D WINDOW";
      return;
    }

    const diff = deadlineMs - now.getTime();
    if (diff <= 0) {
      el.countdownTimer.textContent = "WINDOW CLOSED";
      return;
    }

    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    el.countdownTimer.textContent = `${pad2(d)}D ${pad2(h)}H ${pad2(m)}M ${pad2(s)}S`;
  }

  /* ===========================
     2. QUESTION MEMORY, HISTORY & WINNERS
     =========================== */
  function rememberQuestion(qObj) {
    const qKey = normalizeQuestionKey(qObj.question);
    if (!qKey) return;
    const memory = readJsonStorage(STORAGE_KEYS.QUESTION_MEMORY, {});
    if (!memory[qKey]) {
      memory[qKey] = {
        firstSeenAt: Date.now(),
        date: qObj.date || new Date().toISOString().slice(0, 10)
      };
      writeJsonStorage(STORAGE_KEYS.QUESTION_MEMORY, memory);
    }
  }

  function mergeHistorySources(remoteHistory, activeQ, localHistory) {
    const map = new Map();
    let maxRound = 0;

    const ingest = (item) => {
      if (!item || !item.question) return;
      const key = normalizeQuestionKey(item.question);
      if (!key) return;
      const existing = map.get(key);
      const r = Number(item.round) || (existing ? existing.round : 0);
      if (r > maxRound) maxRound = r;

      if (!existing) {
        const assignedRound = r || maxRound + 1;
        if (assignedRound > maxRound) maxRound = assignedRound;
        map.set(key, {
          round: assignedRound,
          id: item.id || `round-${String(assignedRound).padStart(3, "0")}`,
          date: item.date || new Date().toISOString().slice(0, 10),
          category: item.category || "HOSTEL DROP",
          reward: item.reward || "SNICKERS OR KITKAT",
          question: item.question.trim()
        });
      }
    };

    (Array.isArray(remoteHistory) ? remoteHistory : []).forEach(ingest);
    (Array.isArray(localHistory) ? localHistory : []).forEach(ingest);
    if (activeQ) ingest(activeQ);

    const merged = Array.from(map.values());
    merged.sort((a, b) => (a.round || 0) - (b.round || 0));
    return merged;
  }

  async function fetchJsonNoCache(path) {
    if (window.location.protocol === "file:") {
      throw new Error("file-protocol");
    }
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${path}${sep}t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function applyActiveQuestion(qObj, resolvedRoundNum, isChanged) {
    state.currentQuestion = {
      ...qObj,
      round: resolvedRoundNum,
      id: qObj.id || `round-${String(resolvedRoundNum).padStart(3, "0")}`,
      date: qObj.date || new Date().toISOString().slice(0, 10)
    };

    const roundStr = pad2(resolvedRoundNum);
    if (el.roundLabel) el.roundLabel.textContent = roundStr;
    if (el.formRoundBadge) el.formRoundBadge.textContent = `ROUND ${roundStr}`;
    if (el.rewardLabel) el.rewardLabel.textContent = qObj.reward || "SNICKERS OR KITKAT";
    if (el.questionCategory) el.questionCategory.textContent = qObj.category || "HOSTEL DROP";
    if (el.questionDateTag) el.questionDateTag.textContent = `DROP ${state.currentQuestion.date}`;

    if (state.decoder) {
      state.decoder.decode(state.currentQuestion.question);
    } else if (el.cipherQuestion) {
      el.cipherQuestion.textContent = state.currentQuestion.question;
    }

    if (isChanged) {
      state.startedAt = Date.now();
      state.pasteAttempts = 0;
      state.tabSwitches = 0;
      if (el.dropAlert) el.dropAlert.classList.remove("hidden");
      setTimeout(() => {
        if (el.dropAlert) el.dropAlert.classList.add("hidden");
      }, 9000);
    }

    updateClockAndCountdown();
  }

  async function resolveWinnersFromSheet(winnersList) {
    const valid = (Array.isArray(winnersList) ? winnersList : []).filter(
      (w) => w && String(w.name || "").trim() && normalizePhone10(w.phone).length >= 10
    );
    if (!valid.length) return;

    // Seed with name from winners.json immediately
    valid.forEach((w) => {
      const r = Number(w.round) || 0;
      if (r && !state.resolvedWinners.has(r)) {
        state.resolvedWinners.set(r, { name: String(w.name).trim(), photoUrl: "" });
      }
    });

    if (!CFG.APPS_SCRIPT_URL) return;

    try {
      const res = await fetch(CFG.APPS_SCRIPT_URL, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "resolveWinners", winners: valid })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.winners)) {
        data.winners.forEach((w) => {
          if (w && w.round) {
            state.resolvedWinners.set(Number(w.round), {
              name: w.name || "",
              photoUrl: w.photoUrl || ""
            });
          }
        });
        if (el.historyModal && !el.historyModal.classList.contains("hidden")) {
          renderHistoryModal();
        }
      }
    } catch (_) {}
  }

  async function syncQuestions(isPolling = false) {
    let activeQ = null;
    let remoteHistory = [];
    let winners = [];
    let usingFallback = false;

    try {
      [activeQ, remoteHistory, winners] = await Promise.all([
        fetchJsonNoCache("question.json"),
        fetchJsonNoCache("history.json").catch(() => []),
        fetchJsonNoCache("winners.json").catch(() => [])
      ]);
    } catch (_) {
      usingFallback = true;
      activeQ = FALLBACK.question || null;
      remoteHistory = FALLBACK.history || [];
      winners = FALLBACK.winners || [];
    }

    if (!activeQ || !activeQ.question) return;

    rememberQuestion(activeQ);

    const localHist = readJsonStorage(STORAGE_KEYS.SEEN_HISTORY, []);
    state.historyItems = mergeHistorySources(remoteHistory, activeQ, localHist);
    writeJsonStorage(STORAGE_KEYS.SEEN_HISTORY, state.historyItems);

    const activeQKey = normalizeQuestionKey(activeQ.question);
    const matchedItem = state.historyItems.find((it) => normalizeQuestionKey(it.question) === activeQKey);
    const resolvedRound = Number(activeQ.round) || (matchedItem ? matchedItem.round : state.historyItems.length) || 1;

    const prevStoredKey = localStorage.getItem(STORAGE_KEYS.ACTIVE_Q_KEY) || "";
    const changedSinceLastVisit = Boolean(prevStoredKey && prevStoredKey !== activeQKey);
    const changedLive = Boolean(state.activeQKey && state.activeQKey !== activeQKey);

    if (!state.activeQKey || changedLive) {
      state.activeQKey = activeQKey;
      localStorage.setItem(STORAGE_KEYS.ACTIVE_Q_KEY, activeQKey);
      applyActiveQuestion(activeQ, resolvedRound, changedLive || changedSinceLastVisit);
    }

    if (el.historyCount) {
      el.historyCount.textContent = pad2(state.historyItems.length);
    }
    if (el.syncStatus) {
      el.syncStatus.textContent = usingFallback ? "ACTIVE" : "LIVE";
    }

    state.winnersConfig = Array.isArray(winners) ? winners : [];
    resolveWinnersFromSheet(state.winnersConfig);
  }

  function renderHistoryModal() {
    if (!el.historyList) return;
    el.historyList.innerHTML = "";

    const items = [...state.historyItems];
    if (state.historyNewestFirst) items.reverse();

    if (items.length === 0) {
      el.historyList.innerHTML = `<p class="muted-cream">No archived questions yet.</p>`;
      return;
    }

    const activeKey = normalizeQuestionKey(state.currentQuestion && state.currentQuestion.question);

    items.forEach((item) => {
      const isActive = normalizeQuestionKey(item.question) === activeKey;
      const card = document.createElement("article");
      card.className = `history-item${isActive ? " is-active" : ""}`;

      const meta = document.createElement("div");
      meta.className = "history-meta";

      const left = document.createElement("span");
      left.className = "telemetry-label";
      left.textContent = `ROUND ${pad2(item.round)} · ${item.date} · ${item.category}`;

      const right = document.createElement("span");
      right.className = isActive ? "lime-badge" : "telemetry-label";
      right.textContent = isActive ? "ACTIVE DROP" : item.reward;

      meta.appendChild(left);
      meta.appendChild(right);

      const qText = document.createElement("p");
      qText.className = "history-q";
      qText.textContent = item.question;

      card.appendChild(meta);
      card.appendChild(qText);

      const winner = state.resolvedWinners.get(Number(item.round));
      if (winner && winner.name) {
        const winBox = document.createElement("div");
        winBox.className = "winner-card";

        if (winner.photoUrl) {
          const img = document.createElement("img");
          img.className = "winner-avatar";
          img.src = winner.photoUrl;
          img.alt = `${winner.name} face photo`;
          img.referrerPolicy = "no-referrer";
          img.onerror = () => {
            const fb = document.createElement("div");
            fb.className = "winner-avatar winner-avatar--fallback";
            fb.textContent = winner.name.slice(0, 2).toUpperCase();
            img.replaceWith(fb);
          };
          winBox.appendChild(img);
        } else {
          const fb = document.createElement("div");
          fb.className = "winner-avatar winner-avatar--fallback";
          fb.textContent = winner.name.slice(0, 2).toUpperCase();
          winBox.appendChild(fb);
        }

        const info = document.createElement("div");
        info.className = "winner-info";

        const tag = document.createElement("span");
        tag.className = "telemetry-label";
        tag.textContent = "ROUND WINNER";

        const wName = document.createElement("span");
        wName.className = "winner-name";
        wName.textContent = winner.name;

        info.appendChild(tag);
        info.appendChild(wName);
        winBox.appendChild(info);
        card.appendChild(winBox);
      }

      el.historyList.appendChild(card);
    });
  }

  /* ===========================
     3. ANTI-AI & DRAFT GUARDS
     =========================== */
  function setupAntiAiGuards() {
    if (!el.inputAnswer) return;

    try {
      const draft = localStorage.getItem(STORAGE_KEYS.DRAFT_ANSWER);
      if (draft) {
        el.inputAnswer.value = draft;
        updateWordCount();
      }
    } catch (_) {}

    el.inputAnswer.addEventListener("input", () => {
      updateWordCount();
      try {
        localStorage.setItem(STORAGE_KEYS.DRAFT_ANSWER, el.inputAnswer.value);
      } catch (_) {}
    });

    const blockPaste = (e) => {
      e.preventDefault();
      state.pasteAttempts += 1;
      if (el.pasteWarning) {
        el.pasteWarning.textContent = `Paste blocked (${state.pasteAttempts}). Type your original thoughts directly.`;
        el.pasteWarning.style.color = "#991b1b";
      }
    };

    el.inputAnswer.addEventListener("paste", blockPaste);
    el.inputAnswer.addEventListener("drop", blockPaste);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) state.tabSwitches += 1;
    });
  }

  function updateWordCount() {
    if (!el.inputAnswer || !el.wordCounter) return;
    const text = el.inputAnswer.value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    el.wordCounter.textContent = `${words} ${words === 1 ? "WORD" : "WORDS"}`;
  }

  /* ===========================
     4. FACE PHOTO CAPTURE & COMPRESSION
     =========================== */
  function stopCameraStream() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((t) => t.stop());
      state.cameraStream = null;
    }
    if (el.cameraStream) el.cameraStream.classList.add("hidden");
  }

  function compressImageSource(source, sourceWidth, sourceHeight) {
    const maxDim = CFG.PHOTO_MAX_DIMENSION || 480;
    const quality = CFG.PHOTO_JPEG_QUALITY || 0.78;
    const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
    const targetW = Math.max(1, Math.round(sourceWidth * scale));
    const targetH = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    const kb = Math.max(1, Math.round(approxBytes / 1024));

    state.compressedPhotoBase64 = dataUrl;
    if (el.photoPreview) {
      el.photoPreview.src = dataUrl;
      el.photoPreview.classList.remove("hidden");
    }
    if (el.photoPlaceholder) el.photoPlaceholder.classList.add("hidden");
    if (el.btnRetakePhoto) el.btnRetakePhoto.classList.remove("hidden");
    if (el.btnSnapPhoto) el.btnSnapPhoto.classList.add("hidden");
    if (el.photoSizeLabel) el.photoSizeLabel.textContent = `READY · ${kb} KB`;
  }

  function setupPhotoHandlers() {
    if (el.btnOpenCamera) {
      el.btnOpenCamera.addEventListener("click", async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          showFeedback("warn", "Live camera API unavailable in this browser. Use Upload Photo instead.");
          return;
        }
        try {
          stopCameraStream();
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
            audio: false
          });
          state.cameraStream = stream;
          el.cameraStream.srcObject = stream;
          el.cameraStream.classList.remove("hidden");
          el.photoPreview.classList.add("hidden");
          el.photoPlaceholder.classList.add("hidden");
          el.btnSnapPhoto.classList.remove("hidden");
          el.btnRetakePhoto.classList.add("hidden");
        } catch (err) {
          showFeedback("error", `Camera permission denied or unavailable (${err.message}).`);
        }
      });
    }

    if (el.btnSnapPhoto) {
      el.btnSnapPhoto.addEventListener("click", () => {
        if (!el.cameraStream || !el.cameraStream.videoWidth) return;
        compressImageSource(
          el.cameraStream,
          el.cameraStream.videoWidth,
          el.cameraStream.videoHeight
        );
        stopCameraStream();
      });
    }

    if (el.inputPhotoFile) {
      el.inputPhotoFile.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        stopCameraStream();

        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => compressImageSource(img, img.naturalWidth, img.naturalHeight);
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (el.btnRetakePhoto) {
      el.btnRetakePhoto.addEventListener("click", () => {
        stopCameraStream();
        state.compressedPhotoBase64 = "";
        el.photoPreview.classList.add("hidden");
        el.photoPreview.src = "";
        el.photoPlaceholder.classList.remove("hidden");
        el.btnRetakePhoto.classList.add("hidden");
        el.inputPhotoFile.value = "";
        el.photoSizeLabel.textContent = "CLEAR FACE REQUIRED";
      });
    }
  }

  /* ===========================
     5. SUBMISSION (REPLACE DUPLICATES) + POPUP
     =========================== */
  function showFeedback(kind, message) {
    if (!el.submitFeedback) return;
    el.submitFeedback.className = `submit-feedback ${kind}`;
    el.submitFeedback.textContent = message;
    el.submitFeedback.classList.remove("hidden");
  }

  function identityKey(qKey, name, phone) {
    return `${qKey}::${normalizeName(name)}::${normalizePhone10(phone)}`;
  }

  function hasSubmittedIdentityLocally(qKey, name, phone) {
    const map = readJsonStorage(STORAGE_KEYS.SUBMITTED_IDENTITIES, {});
    return Boolean(map[identityKey(qKey, name, phone)]);
  }

  function recordSubmittedIdentityLocally(qKey, name, phone) {
    const map = readJsonStorage(STORAGE_KEYS.SUBMITTED_IDENTITIES, {});
    map[identityKey(qKey, name, phone)] = Date.now();
    writeJsonStorage(STORAGE_KEYS.SUBMITTED_IDENTITIES, map);
  }

  function openSubmissionPopup({ rollNo, phone, treat, status }) {
    if (!el.submissionPopup) return;
    const isUpdated = status === "updated";

    if (el.popupStatusBadge) {
      el.popupStatusBadge.className = isUpdated ? "lime-badge lime-badge--updated" : "lime-badge";
      el.popupStatusBadge.textContent = isUpdated ? "ANSWER CHANGED" : "SUBMITTED ANSWER";
    }

    if (el.popupTitle) {
      el.popupTitle.textContent = isUpdated ? "Existing Entry Replaced" : "Submission Received";
    }

    if (el.popupRollTag) el.popupRollTag.textContent = `ROLL ${rollNo}`;
    if (el.popupSelectedTreat) el.popupSelectedTreat.textContent = treat;

    if (el.popupWhatsappLine) {
      el.popupWhatsappLine.textContent = isUpdated
        ? `Your previous entry for this round has been replaced with your updated answer. Confirmation remains linked to WhatsApp (+${phone}).`
        : `Your fresh answer and face photo have been recorded. Watch WhatsApp (+${phone}) for confirmation.`;
    }

    el.submissionPopup.classList.remove("hidden");
    window.ScrambleDecoder.decodeAll(el.submissionPopup, 680);
  }

  function probeBackendReady(url, timeoutMs = 6000) {
    return new Promise((resolve) => {
      const cbName = `__klarProbe_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const script = document.createElement("script");
      let settled = false;

      const cleanup = () => {
        try { delete window[cbName]; } catch (_) { window[cbName] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(false);
      }, timeoutMs);

      window[cbName] = (data) => {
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

  async function postWithBackoff(url, payload) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("You appear to be offline. Reconnect and try again.");
    }

    const maxRetries = CFG.MAX_SUBMIT_RETRIES || 3;
    const baseDelay = CFG.BASE_RETRY_DELAY_MS || 1200;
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
          signal: controller ? controller.signal : undefined
        });

        if (timeoutId) clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Server returned HTTP ${response.status}`);
        }
        const rawText = await response.text();
        let data;
        try {
          data = JSON.parse(rawText);
        } catch (_) {
          throw new Error("Backend did not return JSON. Ensure Code.gs is saved and deployed as a Web App.");
        }
        if (!data || data.ok === false) {
          const rejectErr = new Error((data && data.error) || "Submission rejected");
          rejectErr.noRetry = true;
          throw rejectErr;
        }
        return data;
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        if (err.noRetry) throw err;

        // If CORS/redirect failed (common on file:// Origin: null or strict browser privacy),
        // verify backend via JSONP probe and complete delivery with no-cors if backend is live.
        const isTransportErr = err.name === "TypeError" || err.name === "AbortError";
        if (isTransportErr) {
          const backendLive = await probeBackendReady(url);
          if (backendLive) {
            await fetch(url, {
              method: "POST",
              mode: "no-cors",
              credentials: "omit",
              redirect: "follow",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: jsonBody
            });
            return { ok: true, status: null };
          }
          if (attempt === maxRetries) {
            throw new Error(
              "Cannot reach Google Apps Script. Make sure apps-script/Code.gs is pasted, saved, and deployed (New version, Access: Anyone)."
            );
          }
        } else if (attempt === maxRetries) {
          throw err;
        }

        const jitter = Math.floor(Math.random() * 750);
        const waitMs = baseDelay * Math.pow(2, attempt) + jitter;
        el.btnSubmitText.textContent = `High Traffic — Retrying (${attempt + 1}/${maxRetries})...`;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }

  function setupFormSubmission() {
    el.treatOptions.forEach((btn) => {
      btn.addEventListener("click", () => {
        el.treatOptions.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");
        state.selectedTreat = btn.dataset.treat || "Snickers";
      });
    });

    el.form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const name = el.inputName.value.trim();
      const rollNo = el.inputRoll.value.trim().toUpperCase();
      const email = el.inputEmail.value.trim();
      const rawPhone = el.inputPhone.value.replace(/\D/g, "");
      const answer = el.inputAnswer.value.trim();
      const pledge = el.inputPledge.checked;

      if (!name || !rollNo || !email || !answer) {
        showFeedback("error", "Please fill in your Name, Roll Number, Email, and Solution.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFeedback("error", "Please enter a valid Email ID.");
        return;
      }
      if (rawPhone.length < 10 || rawPhone.length > 15) {
        showFeedback("error", "Enter a valid 10–15 digit WhatsApp phone number.");
        return;
      }
      if (!state.compressedPhotoBase64) {
        showFeedback("error", "A clear face photo is required before submitting.");
        return;
      }
      if (!pledge) {
        showFeedback("error", "Please confirm the zero-AI honor pledge.");
        return;
      }

      const qKey = state.activeQKey || normalizeQuestionKey(state.currentQuestion && state.currentQuestion.question);
      const roundId = (state.currentQuestion && state.currentQuestion.id) || "round-001";
      const formattedPhone = rawPhone.length === 10 ? `${CFG.DEFAULT_COUNTRY_CODE || "91"}${rawPhone}` : rawPhone;
      const chosenTreat = state.selectedTreat;

      const payload = {
        action: "submit",
        round: state.currentQuestion ? state.currentQuestion.round : 1,
        roundId,
        questionDate: state.currentQuestion ? state.currentQuestion.date : "",
        questionText: state.currentQuestion ? state.currentQuestion.question : "",
        name,
        rollNo,
        email,
        phone: formattedPhone,
        treat: chosenTreat,
        answer,
        photoBase64: state.compressedPhotoBase64,
        meta: {
          timeSpentSeconds: Math.round((Date.now() - state.startedAt) / 1000),
          pasteAttempts: state.pasteAttempts,
          tabSwitches: state.tabSwitches,
          submittedAt: new Date().toISOString()
        }
      };

      if (!CFG.APPS_SCRIPT_URL) {
        showFeedback("error", "Submission endpoint is not configured.");
        return;
      }

      el.btnSubmit.disabled = true;
      el.btnSubmitText.textContent = "Submitting Entry...";

      try {
        const res = await postWithBackoff(CFG.APPS_SCRIPT_URL, payload);
        const wasLocalDup = hasSubmittedIdentityLocally(qKey, name, formattedPhone);
        recordSubmittedIdentityLocally(qKey, name, formattedPhone);
        const finalStatus = (res && res.status) || (wasLocalDup ? "updated" : "created");

        localStorage.removeItem(STORAGE_KEYS.DRAFT_ANSWER);
        el.form.reset();
        el.btnRetakePhoto.click();
        updateWordCount();
        if (el.submitFeedback) el.submitFeedback.classList.add("hidden");

        openSubmissionPopup({
          rollNo,
          phone: formattedPhone,
          treat: chosenTreat,
          status: finalStatus
        });
      } catch (err) {
        showFeedback("error", `Submission failed: ${err.message}. Your draft is saved locally — retry shortly.`);
      } finally {
        el.btnSubmit.disabled = false;
        el.btnSubmitText.textContent = "Submit Entry";
      }
    });
  }

  /* ===========================
     6. MODALS & AUTO-DECODE OBSERVERS
     =========================== */
  function setupModalsAndCipher() {
    state.decoder = new window.ScrambleDecoder(el.cipherQuestion, 780);

    if ("IntersectionObserver" in window && el.cipherQuestion) {
      let firstRun = true;
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              if (firstRun) {
                firstRun = false;
                return;
              }
              if (state.currentQuestion) state.decoder.decode(state.currentQuestion.question);
            }
          });
        },
        { threshold: 0.6 }
      );
      io.observe(el.cipherQuestion);
    }

    const openModal = (modal) => {
      if (!modal) return;
      modal.classList.remove("hidden");
      window.ScrambleDecoder.decodeAll(modal, 680);
    };
    const closeModal = (modal) => modal && modal.classList.add("hidden");

    if (el.btnHistory) {
      el.btnHistory.addEventListener("click", () => {
        renderHistoryModal();
        openModal(el.historyModal);
      });
    }
    if (el.btnSortHistory) {
      el.btnSortHistory.addEventListener("click", () => {
        state.historyNewestFirst = !state.historyNewestFirst;
        el.btnSortHistory.textContent = state.historyNewestFirst ? "Newest First" : "Day 1 First";
        renderHistoryModal();
      });
    }
    if (el.btnCloseHistory) el.btnCloseHistory.addEventListener("click", () => closeModal(el.historyModal));
    if (el.btnRules) el.btnRules.addEventListener("click", () => openModal(el.rulesModal));
    if (el.btnCloseRules) el.btnCloseRules.addEventListener("click", () => closeModal(el.rulesModal));
    if (el.btnClosePopup) el.btnClosePopup.addEventListener("click", () => closeModal(el.submissionPopup));

    [el.historyModal, el.rulesModal, el.submissionPopup].forEach((backdrop) => {
      if (!backdrop) return;
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal(el.historyModal);
        closeModal(el.rulesModal);
        closeModal(el.submissionPopup);
      }
    });
  }

  /* ===========================
     BOOT
     =========================== */
  document.addEventListener("DOMContentLoaded", () => {
    setupModalsAndCipher();
    setupAntiAiGuards();
    setupPhotoHandlers();
    setupFormSubmission();

    updateClockAndCountdown();
    setInterval(updateClockAndCountdown, 1000);

    syncQuestions(false);
    setInterval(() => syncQuestions(true), CFG.QUESTION_POLL_MS || 30000);

    // Decrypt all visible UI text across header, protocol, and entry form on mount
    window.ScrambleDecoder.decodeAll(document.querySelector(".topbar"), 680);
    window.ScrambleDecoder.decodeAll(document.querySelector(".split-arena"), 760);
  });
})();
