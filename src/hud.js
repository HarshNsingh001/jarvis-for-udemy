(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  let hudDot = null;
  let hudStatus = null;
  let hudToggleBtn = null;
  let hudSkipBtn = null;

  ns.updateStatus = function updateStatus(text) {
    if (hudStatus && hudStatus.textContent !== text) {
      hudStatus.textContent = text;
    }
    if (ns.settings.lastStatus !== text) {
      ns.settings.lastStatus = text;
      ns.safeStorageSet({ lastStatus: text });
    }
  };

  ns.renderHudState = function renderHudState() {
    const { hudHost } = ns.state;
    if (!hudHost) return;
    hudHost.style.display = ns.settings.showHud ? "block" : "none";
    if (!hudDot || !hudToggleBtn) return;

    if (ns.settings.enabled) {
      hudDot.classList.add("active");
      hudToggleBtn.textContent = "Stop";
      hudToggleBtn.classList.add("stop");
    } else {
      hudDot.classList.remove("active");
      hudToggleBtn.textContent = "Start";
      hudToggleBtn.classList.remove("stop");
    }
    if (hudStatus) {
      hudStatus.textContent =
        ns.settings.lastStatus || (ns.settings.enabled ? "Running..." : "Paused");
    }
  };

  ns.ensureHud = function ensureHud() {
    if (ns.state.hudHost && document.body && document.body.contains(ns.state.hudHost)) return;
    if (!document.body) return;

    // Remove any orphaned HUDs from previous extension reloads so buttons never get blocked
    document
      .querySelectorAll("#jarvis-udemy-hud, #udemy-auto-completer-hud")
      .forEach((el) => el.remove());

    const host = document.createElement("div");
    host.id = "jarvis-udemy-hud";
    const shadow = host.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <style>
        :host {
          position: fixed;
          bottom: 16px;
          left: 16px;
          z-index: 2147483647;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 10px;
          background: rgba(20, 23, 31, 0.94);
          color: #f1f3f9;
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(8px);
          max-width: 420px;
          font-size: 12px;
        }
        .dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #6b7280;
          flex-shrink: 0;
        }
        .dot.active {
          background: #22c55e;
          box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
        }
        .brand {
          font-weight: 700;
          color: #c4b5fd;
          flex-shrink: 0;
        }
        .status {
          flex: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: #e5e7eb;
        }
        button {
          border: none;
          border-radius: 6px;
          padding: 5px 10px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          flex-shrink: 0;
        }
        .toggle {
          background: #7c3aed;
          color: #fff;
        }
        .toggle.stop {
          background: #dc2626;
        }
        .skip {
          background: #374151;
          color: #f9fafb;
        }
        .skip:hover {
          background: #4b5563;
        }
      </style>
      <div class="card">
        <span class="dot" id="dot"></span>
        <span class="brand">Jarvis</span>
        <span class="status" id="status">Paused</span>
        <button class="toggle" id="toggleBtn" type="button">Start</button>
        <button class="skip" id="skipBtn" type="button" title="Jump to next item">Next</button>
      </div>
    `;

    hudDot = shadow.getElementById("dot");
    hudStatus = shadow.getElementById("status");
    hudToggleBtn = shadow.getElementById("toggleBtn");
    hudSkipBtn = shadow.getElementById("skipBtn");

    hudToggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nextEnabled = !ns.settings.enabled;
      ns.settings.enabled = nextEnabled;
      ns.settings.lastStatus = nextEnabled ? "Started automation..." : "Paused by user";
      if (nextEnabled) {
        ns.state.navAttemptCounts.clear();
        ns.resetItemState();
      } else {
        ns.state.quizAiPending = false;
        ns.state.quizAiPendingSince = 0;
      }
      ns.renderHudState();
      ns.safeStorageSet({
        enabled: nextEnabled,
        lastStatus: ns.settings.lastStatus
      });
    });

    hudSkipBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      ns.advanceToNextItem("Manual skip");
    });

    ns.state.hudHost = host;
    document.body.appendChild(host);
    ns.renderHudState();
  };
})();
