(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  ns.formatTime = function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const s = Math.floor(seconds);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
  };

  ns.isVisible = function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  ns.isButtonEnabled = function isButtonEnabled(btn) {
    if (!btn || !ns.isVisible(btn)) return false;
    if (btn.disabled) return false;
    if (btn.getAttribute("aria-disabled") === "true") return false;
    return true;
  };

  ns.queryAllDeep = function queryAllDeep(root, selector, out = []) {
    if (!root) return out;
    try {
      out.push(...root.querySelectorAll(selector));
      const all = root.querySelectorAll("*");
      for (const el of all) {
        if (el.shadowRoot) {
          ns.queryAllDeep(el.shadowRoot, selector, out);
        }
      }
    } catch {
      // Ignore inaccessible nodes
    }
    return out;
  };

  ns.getQuizDocuments = function getQuizDocuments() {
    const docs = [document];
    const frames = Array.from(document.querySelectorAll("iframe"));
    for (const frame of frames) {
      try {
        if (frame.contentDocument && frame.contentDocument.body) {
          docs.push(frame.contentDocument);
        }
      } catch {
        // Cross-origin iframe; ignore
      }
    }
    return docs;
  };

  ns.getElementTextVariants = function getElementTextVariants(el) {
    if (!el) return [];
    const list = [
      el.innerText || "",
      el.textContent || "",
      el.value || "",
      el.getAttribute("aria-label") || ""
    ];
    const root = el.getRootNode && el.getRootNode();
    if (root && root.host) {
      list.push(root.host.innerText || "", root.host.textContent || "");
    }
    return list.map((s) => String(s).replace(/\s+/g, " ").trim()).filter(Boolean);
  };

  ns.getSidebarContainer = function getSidebarContainer() {
    const selectors = [
      '[data-purpose="course-curriculum"]',
      '[data-purpose="sidebar-content"]',
      '[class*="course-content--course-content"]',
      "aside",
      '[role="complementary"]'
    ];
    for (const sel of selectors) {
      const candidates = Array.from(document.querySelectorAll(sel));
      const match = candidates.find(
        (c) =>
          !c.querySelector(
            'video, main, [data-purpose="question-prompt"], [data-purpose="quiz-start-button"]'
          )
      );
      if (match) return match;
    }
    return null;
  };

  ns.isInsideSidebarOrHud = function isInsideSidebarOrHud(el) {
    if (!el) return false;
    const { hudHost } = ns.state;
    if (hudHost && hudHost.contains(el)) return true;
    if (
      el.closest(
        'form[class*="mc-quiz"], [class*="quiz-page-layout"], [class*="compact-quiz-container"]'
      )
    ) {
      return false;
    }
    if (el.closest('[class*="curriculum-item-link--"]')) {
      return true;
    }
    let cur = el;
    while (cur) {
      const dp = cur.getAttribute && cur.getAttribute("data-purpose");
      // Match numbered sidebar rows (curriculum-item-0, ...), never curriculum-item-view
      if (dp && /^curriculum-item-\d+/i.test(dp)) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  };

  ns.getQuizScopeRoot = function getQuizScopeRoot(doc) {
    if (!doc) return document;
    const mcForm = doc.querySelector('form[class*="mc-quiz"]');
    return (
      doc.querySelector(
        '[class*="quiz-page-layout--container"], [class*="quiz-page-content"], [class*="compact-quiz-container"], [data-purpose="quiz-container"]'
      ) ||
      (mcForm && mcForm.closest('[class*="quiz-page-layout"]')) ||
      doc
    );
  };

  ns.findQuizButton = function findQuizButton(
    purposes,
    textRegex,
    requireEnabled = true,
    scopeToQuiz = true
  ) {
    const docs = ns.getQuizDocuments();
    for (const doc of docs) {
      const scopeRoot = scopeToQuiz ? ns.getQuizScopeRoot(doc) : doc;
      for (const purpose of purposes) {
        const matches = ns.queryAllDeep(scopeRoot, `[data-purpose="${purpose}"]`);
        const el = matches.find(
          (m) =>
            !ns.isInsideSidebarOrHud(m) &&
            (requireEnabled ? ns.isButtonEnabled(m) : ns.isVisible(m))
        );
        if (el) return el;
      }

      if (textRegex) {
        const candidates = ns.queryAllDeep(
          scopeRoot,
          'button, a, [role="button"], input[type="button"], input[type="submit"], [class*="ud-btn"]'
        );
        const found = candidates.find((el) => {
          if (ns.isInsideSidebarOrHud(el)) return false;
          if (requireEnabled ? !ns.isButtonEnabled(el) : !ns.isVisible(el)) return false;
          return ns.getElementTextVariants(el).some((t) => textRegex.test(t));
        });
        if (found) return found;

        const allEls = Array.from(
          scopeRoot.querySelectorAll("button, a, span, div, [role='button']")
        );
        const leafMatch = allEls.find((el) => {
          if (ns.isInsideSidebarOrHud(el) || !ns.isVisible(el)) return false;
          const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 35 || !textRegex.test(txt)) return false;
          const clickable = el.closest('button, a, [role="button"], [class*="ud-btn"]') || el;
          return requireEnabled ? ns.isButtonEnabled(clickable) : ns.isVisible(clickable);
        });
        if (leafMatch) {
          return leafMatch.closest('button, a, [role="button"], [class*="ud-btn"]') || leafMatch;
        }
      }
    }
    return null;
  };

  ns.getExamProgress = function getExamProgress() {
    const docs = ns.getQuizDocuments();
    for (const doc of docs) {
      const nodes = Array.from(
        doc.querySelectorAll('span, div, p, [data-purpose*="progress"], [class*="progress"]')
      );
      for (const el of nodes) {
        if (ns.isInsideSidebarOrHud(el)) continue;
        if (el.closest('aside, [data-purpose="course-curriculum"], [data-purpose="sidebar-content"]')) {
          continue;
        }
        const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
        const parsed = ns.parseExamProgressText(txt);
        if (parsed) return parsed;
      }
    }
    return null;
  };
})();
