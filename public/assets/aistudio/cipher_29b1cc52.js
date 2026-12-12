/**
 * Scramble Decode Cipher Engine
 * - 30fps glyph randomization using &, %, /, #, 1, @, 0
 * - Unresolved glyphs tinted #D4F838, locking left-to-right into #FFFFFF over ~780ms
 * - Includes ScrambleDecoder.decodeAll(root) to decrypt all UI text across the page & modals
 */
(function initCipherModule() {
  "use strict";

  const CIPHER_GLYPHS = ["&", "%", "/", "#", "1", "@", "0"];
  const FRAME_INTERVAL_MS = 1000 / 30; // 30fps
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "INPUT", "TEXTAREA", "VIDEO", "IMG", "SVG"]);
  const SKIP_IDS = new Set(["live-date", "live-clock", "countdown-timer", "cipher-question"]);
  const activeElementTimers = new WeakMap();

  class ScrambleDecoder {
    constructor(element, durationMs = 780) {
      this.element = element;
      this.durationMs = durationMs;
      this.timerId = null;
      this.spans = [];
      this.targetText = "";
    }

    decode(newText) {
      if (!this.element) return;
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }

      this.targetText = String(newText || "").toUpperCase();
      this.element.innerHTML = "";
      this.spans = [];

      const fragment = document.createDocumentFragment();
      const tokens = this.targetText.split(/(\s+)/);

      tokens.forEach((token) => {
        if (/^\s+$/.test(token)) {
          fragment.appendChild(document.createTextNode(token));
          return;
        }
        const wordWrap = document.createElement("span");
        wordWrap.style.display = "inline-block";
        wordWrap.style.whiteSpace = "nowrap";

        for (let i = 0; i < token.length; i++) {
          const ch = token[i];
          const span = document.createElement("span");
          span.className = "cipher-glyph scrambling";
          span.dataset.target = ch;
          span.textContent = CIPHER_GLYPHS[Math.floor(Math.random() * CIPHER_GLYPHS.length)];
          wordWrap.appendChild(span);
          this.spans.push(span);
        }

        fragment.appendChild(wordWrap);
      });

      this.element.appendChild(fragment);

      const totalChars = this.spans.length;
      if (totalChars === 0) return;

      const startTime = performance.now();

      this.timerId = setInterval(() => {
        const elapsed = performance.now() - startTime;
        const progress = Math.min(elapsed / this.durationMs, 1);
        const lockedCount = Math.floor(progress * totalChars);

        for (let i = 0; i < totalChars; i++) {
          const span = this.spans[i];
          if (i < lockedCount || progress >= 1) {
            if (!span.classList.contains("locked")) {
              span.textContent = span.dataset.target;
              span.classList.remove("scrambling");
              span.classList.add("locked");
            }
          } else {
            span.textContent = CIPHER_GLYPHS[Math.floor(Math.random() * CIPHER_GLYPHS.length)];
          }
        }

        if (progress >= 1) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
      }, FRAME_INTERVAL_MS);
    }

    static decodeTextNode(textNode, durationMs = 700) {
      const parent = textNode.parentElement;
      if (!parent) return;

      const original = textNode.nodeValue;
      if (!original || !original.trim()) return;

      if (!textNode.__origText) {
        textNode.__origText = original;
      }
      const target = textNode.__origText;

      const existingTimer = activeElementTimers.get(textNode);
      if (existingTimer) clearInterval(existingTimer);

      const chars = Array.from(target);
      const nonSpaceIndices = [];
      for (let i = 0; i < chars.length; i++) {
        if (!/\s/.test(chars[i])) nonSpaceIndices.push(i);
      }
      if (!nonSpaceIndices.length) return;

      const startTime = performance.now();
      const timerId = setInterval(() => {
        const elapsed = performance.now() - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        const lockedCount = Math.floor(progress * nonSpaceIndices.length);

        const out = chars.slice();
        for (let k = lockedCount; k < nonSpaceIndices.length; k++) {
          out[nonSpaceIndices[k]] = CIPHER_GLYPHS[Math.floor(Math.random() * CIPHER_GLYPHS.length)];
        }
        textNode.nodeValue = out.join("");

        if (progress >= 1) {
          clearInterval(timerId);
          activeElementTimers.delete(textNode);
          textNode.nodeValue = target;
          parent.classList.remove("cipher-inline-scrambling");
        } else {
          parent.classList.add("cipher-inline-scrambling");
        }
      }, FRAME_INTERVAL_MS);

      activeElementTimers.set(textNode, timerId);
    }

    static decodeAll(rootElement, durationMs = 700) {
      if (!rootElement) return;
      const walker = document.createTreeWalker(rootElement, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          let p = node.parentElement;
          while (p && p !== rootElement.parentElement) {
            if (SKIP_TAGS.has(p.tagName) || SKIP_IDS.has(p.id) || p.classList.contains("hidden")) {
              return NodeFilter.FILTER_REJECT;
            }
            p = p.parentElement;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const nodes = [];
      let current;
      while ((current = walker.nextNode())) {
        nodes.push(current);
      }

      nodes.forEach((node) => {
        // Stagger slightly only up to 120ms so everything decrypts crisply together
        const jitterDuration = durationMs + Math.floor(Math.random() * 140);
        ScrambleDecoder.decodeTextNode(node, jitterDuration);
      });
    }
  }

  window.ScrambleDecoder = ScrambleDecoder;
})();
