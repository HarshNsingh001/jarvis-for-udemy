const CONTENT_FILES = [
  "src/constants.js",
  "src/dom.js",
  "src/navigation.js",
  "src/video.js",
  "src/article.js",
  "src/quiz.js",
  "src/hud.js",
  "src/main.js"
];

const UDEMY_LEARN_URL_RE = /^https:\/\/([^/]+\.)?udemy\.com\/course\/[^/]+\/learn\//i;

const DEFAULT_STATS = {
  videos: 0,
  articles: 0,
  quizzes: 0
};

const DEFAULT_SETTINGS = {
  enabled: false,
  endBufferSeconds: 15,
  quizMode: "ai",
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
  skipLab: true,
  autoCompleteArticles: true,
  skipCompleted: false,
  showHud: true,
  debugMode: false,
  stats: { ...DEFAULT_STATS },
  lastStatus: "Paused"
};

const els = {
  statusDot: document.getElementById("statusDot"),
  statusText: document.getElementById("statusText"),
  tabBadge: document.getElementById("tabBadge"),
  statVideos: document.getElementById("statVideos"),
  statArticles: document.getElementById("statArticles"),
  statQuizzes: document.getElementById("statQuizzes"),
  resetStatsBtn: document.getElementById("resetStatsBtn"),
  toggleBtn: document.getElementById("toggleBtn"),
  bufferInput: document.getElementById("bufferInput"),
  quizMode: document.getElementById("quizMode"),
  aiConfigBox: document.getElementById("aiConfigBox"),
  geminiModel: document.getElementById("geminiModel"),
  geminiApiKey: document.getElementById("geminiApiKey"),
  toggleKeyBtn: document.getElementById("toggleKeyBtn"),
  testKeyBtn: document.getElementById("testKeyBtn"),
  keyStatus: document.getElementById("keyStatus"),
  autoCompleteArticles: document.getElementById("autoCompleteArticles"),
  skipLab: document.getElementById("skipLab"),
  skipCompleted: document.getElementById("skipCompleted"),
  showHud: document.getElementById("showHud"),
  debugMode: document.getElementById("debugMode"),
  lastAction: document.getElementById("lastAction"),
  resetDefaultsBtn: document.getElementById("resetDefaultsBtn")
};

function render(state) {
  const enabled = Boolean(state.enabled);
  els.statusDot.classList.toggle("active", enabled);
  els.statusText.textContent = enabled ? "Running" : "Paused";
  els.toggleBtn.textContent = enabled ? "Stop Automation" : "Start Automation";
  els.toggleBtn.classList.toggle("btn-primary", !enabled);
  els.toggleBtn.classList.toggle("btn-danger", enabled);

  const stats = state.stats || DEFAULT_STATS;
  els.statVideos.textContent = String(stats.videos || 0);
  els.statArticles.textContent = String(stats.articles || 0);
  els.statQuizzes.textContent = String(stats.quizzes || 0);

  els.bufferInput.value = state.endBufferSeconds ?? 15;
  const quizMode = state.quizMode || "ai";
  els.quizMode.value = quizMode;
  els.aiConfigBox.classList.toggle("hidden", quizMode !== "ai");

  const modelVal = state.geminiModel || "gemini-2.5-flash";
  if (!Array.from(els.geminiModel.options).some((opt) => opt.value === modelVal)) {
    const opt = document.createElement("option");
    opt.value = modelVal;
    opt.textContent = modelVal;
    els.geminiModel.appendChild(opt);
  }
  els.geminiModel.value = modelVal;

  if (document.activeElement !== els.geminiApiKey) {
    els.geminiApiKey.value = state.geminiApiKey || "";
  }

  els.autoCompleteArticles.checked = state.autoCompleteArticles !== false;
  els.skipLab.checked = state.skipLab !== false;
  els.skipCompleted.checked = Boolean(state.skipCompleted);
  els.showHud.checked = state.showHud !== false;
  els.debugMode.checked = Boolean(state.debugMode);
  els.lastAction.textContent =
    state.lastStatus || (enabled ? "Monitoring Udemy page..." : "Open a Udemy course lecture to begin.");
}

function saveSettings(partial) {
  chrome.storage.local.get(DEFAULT_SETTINGS, (current) => {
    const next = { ...current, ...partial };
    chrome.storage.local.set(next, () => render(next));
  });
}

function checkActiveTab() {
  if (!chrome.tabs) return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (tab && tab.url && UDEMY_LEARN_URL_RE.test(tab.url)) {
      els.tabBadge.textContent = "Udemy Active";
      els.tabBadge.classList.add("connected");
    } else {
      els.tabBadge.textContent = "Not on Udemy";
      els.tabBadge.classList.remove("connected");
    }
  });
}

function ensureContentScriptOnActiveTab() {
  if (!chrome.tabs || !chrome.scripting) return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.id || !tab.url || !UDEMY_LEARN_URL_RE.test(tab.url)) {
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: "PING" }, () => {
      if (chrome.runtime.lastError) {
        chrome.scripting.executeScript(
          {
            target: { tabId: tab.id },
            files: CONTENT_FILES
          },
          () => {
            if (chrome.runtime.lastError) {
              saveSettings({ lastStatus: "Please refresh the Udemy tab (F5) once." });
            }
          }
        );
      }
    });
  });
}

chrome.storage.local.get(DEFAULT_SETTINGS, render);
checkActiveTab();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  chrome.storage.local.get(DEFAULT_SETTINGS, render);
});

els.toggleBtn.addEventListener("click", () => {
  chrome.storage.local.get(DEFAULT_SETTINGS, (current) => {
    const nextEnabled = !current.enabled;
    saveSettings({
      enabled: nextEnabled,
      lastStatus: nextEnabled ? "Started automation..." : "Paused by user"
    });
    if (nextEnabled) {
      ensureContentScriptOnActiveTab();
    }
  });
});

els.resetStatsBtn.addEventListener("click", () => {
  saveSettings({ stats: { ...DEFAULT_STATS } });
});

els.resetDefaultsBtn.addEventListener("click", () => {
  chrome.storage.local.get(DEFAULT_SETTINGS, (current) => {
    const preservedKey = current.geminiApiKey || "";
    const resetState = {
      ...DEFAULT_SETTINGS,
      geminiApiKey: preservedKey,
      lastStatus: "Settings reset to defaults"
    };
    chrome.storage.local.set(resetState, () => render(resetState));
  });
});

els.bufferInput.addEventListener("change", () => {
  const parsed = parseInt(els.bufferInput.value, 10);
  const clamped = Number.isFinite(parsed) ? Math.min(120, Math.max(3, parsed)) : 15;
  els.bufferInput.value = clamped;
  saveSettings({ endBufferSeconds: clamped });
});

els.quizMode.addEventListener("change", () => {
  saveSettings({ quizMode: els.quizMode.value });
});

els.geminiModel.addEventListener("change", () => {
  saveSettings({ geminiModel: els.geminiModel.value });
});

els.geminiApiKey.addEventListener("input", () => {
  saveSettings({ geminiApiKey: els.geminiApiKey.value.trim() });
});

els.toggleKeyBtn.addEventListener("click", () => {
  const isHidden = els.geminiApiKey.type === "password";
  els.geminiApiKey.type = isHidden ? "text" : "password";
  els.toggleKeyBtn.textContent = isHidden ? "Hide" : "Show";
});

els.testKeyBtn.addEventListener("click", () => {
  const apiKey = els.geminiApiKey.value.trim();
  const model = els.geminiModel.value;
  if (!apiKey) {
    els.keyStatus.textContent = "Enter a Gemini API key first.";
    els.keyStatus.className = "key-status err";
    return;
  }
  els.keyStatus.textContent = "Testing key...";
  els.keyStatus.className = "key-status";
  chrome.runtime.sendMessage({ type: "TEST_GEMINI_KEY", apiKey, model }, (res) => {
    if (chrome.runtime.lastError) {
      els.keyStatus.textContent = chrome.runtime.lastError.message;
      els.keyStatus.className = "key-status err";
      return;
    }
    if (res && res.ok) {
      const used = res.modelUsed ? ` (${res.modelUsed})` : "";
      els.keyStatus.textContent = `Key valid!${used}`;
      els.keyStatus.className = "key-status ok";
    } else {
      els.keyStatus.textContent = (res && res.error) || "Key test failed.";
      els.keyStatus.className = "key-status err";
    }
  });
});

els.autoCompleteArticles.addEventListener("change", () =>
  saveSettings({ autoCompleteArticles: els.autoCompleteArticles.checked })
);
els.skipLab.addEventListener("change", () => saveSettings({ skipLab: els.skipLab.checked }));
els.skipCompleted.addEventListener("change", () =>
  saveSettings({ skipCompleted: els.skipCompleted.checked })
);
els.showHud.addEventListener("change", () => saveSettings({ showHud: els.showHud.checked }));
els.debugMode.addEventListener("change", () => saveSettings({ debugMode: els.debugMode.checked }));
