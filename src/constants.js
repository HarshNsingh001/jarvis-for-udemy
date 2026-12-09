(() => {
  "use strict";

  const ns = (globalThis.__JarvisUdemy = globalThis.__JarvisUdemy || {});

  ns.CONTENT_FILES = [
    "src/constants.js",
    "src/dom.js",
    "src/navigation.js",
    "src/video.js",
    "src/article.js",
    "src/quiz.js",
    "src/hud.js",
    "src/main.js"
  ];

  ns.UDEMY_LEARN_URL_RE = /^https:\/\/([^/]+\.)?udemy\.com\/course\/[^/]+\/learn\//i;

  ns.DEFAULT_STATS = {
    videos: 0,
    articles: 0,
    quizzes: 0
  };

  ns.DEFAULT_SETTINGS = {
    enabled: false,
    endBufferSeconds: 15,
    quizMode: "ai",
    geminiApiKey: "",
    geminiModel: "gemini-2.5-flash",
    skipLab: true,
    autoCompleteArticles: true,
    skipCompleted: false,
    showHud: true,
    stats: { ...ns.DEFAULT_STATS },
    lastStatus: "Paused"
  };

  ns.settings = { ...ns.DEFAULT_SETTINGS };

  ns.state = {
    currentItemKey: "",
    itemEnteredAt: Date.now(),
    seekDoneForItem: false,
    seekAttempts: 0,
    lastSeekAt: 0,
    lastPlayTriggerAt: 0,
    videoEndedAt: 0,
    videoCounted: false,
    articleScrollStep: 0,
    articleCompleteClicked: false,
    articleMarkedAt: 0,
    articleCounted: false,
    lastNavigationAt: 0,
    lastExpandedSectionAt: 0,
    navAttemptCounts: new Map(),
    lastVisitedIndex: -1,
    quizActionAt: 0,
    quizAiPending: false,
    quizAiPendingSince: 0,
    quizLastSig: "",
    quizAiAskedSigs: new Set(),
    quizCheckedSigs: new Set(),
    quizWrongIndices: new Map(),
    quizFinishedOnItem: false,
    quizCounted: false,
    hudHost: null
  };

  ns.getItemKeyFromUrl = function getItemKeyFromUrl() {
    if (typeof location === "undefined") return "";
    return `${location.origin}${location.pathname}`;
  };

  ns.resetItemState = function resetItemState() {
    const st = ns.state;
    st.currentItemKey = ns.getItemKeyFromUrl();
    st.itemEnteredAt = Date.now();
    st.seekDoneForItem = false;
    st.seekAttempts = 0;
    st.lastSeekAt = 0;
    st.lastPlayTriggerAt = 0;
    st.videoEndedAt = 0;
    st.videoCounted = false;
    st.articleScrollStep = 0;
    st.articleCompleteClicked = false;
    st.articleMarkedAt = 0;
    st.articleCounted = false;

    st.quizActionAt = 0;
    st.quizAiPending = false;
    st.quizAiPendingSince = 0;
    st.quizLastSig = "";
    st.quizAiAskedSigs.clear();
    st.quizCheckedSigs.clear();
    st.quizWrongIndices.clear();
    st.quizFinishedOnItem = false;
    st.quizCounted = false;
  };

  /**
   * Parse section completion ratio like "4 / 5" or "18 / 18" from header text.
   * @param {string} text
   * @returns {{ done: number, total: number } | null}
   */
  ns.parseSectionRatio = function parseSectionRatio(text) {
    if (!text) return null;
    const match = String(text).match(/(\d+)\s*\/\s*(\d+)/);
    if (!match) return null;
    const done = Number(match[1]);
    const total = Number(match[2]);
    if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return null;
    return { done, total };
  };

  /**
   * Parse exam / quiz progress like "22/40" or "Question 22 of 40".
   * @param {string} text
   * @returns {{ current: number, total: number } | null}
   */
  ns.parseExamProgressText = function parseExamProgressText(text) {
    if (!text) return null;
    const cleaned = String(text).replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length > 45) return null;

    const slashMatch = cleaned.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (slashMatch) {
      const current = Number(slashMatch[1]);
      const total = Number(slashMatch[2]);
      if (total > 0 && current >= 1 && current <= total) {
        return { current, total };
      }
    }

    const qOfMatch = cleaned.match(/^Question\s+(\d+)\s+of\s+(\d+)\b/i);
    if (qOfMatch) {
      const current = Number(qOfMatch[1]);
      const total = Number(qOfMatch[2]);
      if (total > 0 && current >= 1 && current <= total) {
        return { current, total };
      }
    }

    return null;
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ns;
  }
})();
