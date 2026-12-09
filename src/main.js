(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  if (window.__jarvisUdemyLoaded) return;
  window.__jarvisUdemyLoaded = true;

  let tickTimer = null;

  ns.isContextValid = function isContextValid() {
    try {
      return Boolean(chrome && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  };

  ns.safeStorageSet = function safeStorageSet(obj) {
    if (!ns.isContextValid()) return;
    try {
      chrome.storage.local.set(obj);
    } catch {
      if (tickTimer) clearInterval(tickTimer);
    }
  };

  ns.incrementStat = function incrementStat(field) {
    const currentStats = {
      ...ns.DEFAULT_STATS,
      ...(ns.settings.stats || {})
    };
    currentStats[field] = (Number(currentStats[field]) || 0) + 1;
    ns.settings.stats = currentStats;
    ns.safeStorageSet({ stats: currentStats });
  };

  function tick() {
    if (!ns.isContextValid()) {
      if (tickTimer) clearInterval(tickTimer);
      if (ns.state.hudHost) {
        ns.state.hudHost.remove();
        ns.state.hudHost = null;
      }
      return;
    }

    ns.ensureHud();

    const newKey = ns.getItemKeyFromUrl();
    if (newKey !== ns.state.currentItemKey) {
      ns.resetItemState();
    }

    if (!ns.settings.enabled) return;

    if (ns.isQuizPage()) {
      if (ns.settings.quizMode === "skip") {
        if (Date.now() - ns.state.itemEnteredAt >= 1200) {
          ns.advanceToNextItem("Skipped Quiz");
        } else {
          ns.updateStatus("Quiz detected, skipping...");
        }
      } else {
        ns.handleQuizPage();
      }
      return;
    }

    if (ns.isLabOrExercisePage()) {
      if (ns.settings.skipLab) {
        if (Date.now() - ns.state.itemEnteredAt >= 1200) {
          ns.advanceToNextItem("Skipped Lab");
        } else {
          ns.updateStatus("Lab detected, skipping...");
        }
      } else {
        ns.updateStatus("Paused on Lab (skip disabled)");
      }
      return;
    }

    const video = ns.getActiveVideo();
    if (video) {
      ns.handleVideoLecture(video);
      return;
    }

    ns.handleArticleLecture();
  }

  chrome.storage.local.get(ns.DEFAULT_SETTINGS, (stored) => {
    ns.settings = {
      ...ns.DEFAULT_SETTINGS,
      ...stored,
      stats: { ...ns.DEFAULT_STATS, ...((stored && stored.stats) || {}) }
    };
    // Backwards compatibility if older version stored skipArticle
    if (typeof stored.skipArticle === "boolean" && typeof stored.autoCompleteArticles !== "boolean") {
      ns.settings.autoCompleteArticles = stored.skipArticle;
    }
    ns.ensureHud();
    ns.renderHudState();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let shouldReset = false;
    for (const [key, change] of Object.entries(changes)) {
      ns.settings[key] = change.newValue;
      if (key === "enabled" && change.newValue === true) {
        shouldReset = true;
      }
    }
    if (shouldReset) {
      ns.state.navAttemptCounts.clear();
      ns.resetItemState();
    }
    ns.renderHudState();
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "PING") {
      sendResponse({ ok: true });
    }
  });

  window.addEventListener("popstate", ns.resetItemState);
  tickTimer = setInterval(tick, 1000);
})();
