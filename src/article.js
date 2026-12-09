(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  function findArticleScrollContainer() {
    const selectors = [
      '[data-purpose="lecture-content"]',
      '[class*="article-asset--container"]',
      '[class*="text-viewer--container"]',
      '[class*="curriculum-item-view--content"]',
      "main"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.scrollHeight > el.clientHeight + 20) {
        return el;
      }
    }
    return document.scrollingElement || document.documentElement;
  }

  function findMarkAsCompleteButton() {
    const byPurpose = document.querySelector(
      '[data-purpose="mark-as-complete"], [data-purpose="mark-complete"]'
    );
    if (byPurpose && !ns.isInsideSidebarOrHud(byPurpose) && ns.isButtonEnabled(byPurpose)) {
      return byPurpose;
    }

    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    return (
      buttons.find((btn) => {
        if (ns.isInsideSidebarOrHud(btn) || !ns.isButtonEnabled(btn)) return false;
        const txt = (btn.innerText || btn.textContent || "").replace(/\s+/g, " ").trim();
        return /^Mark as complete\b/i.test(txt);
      }) || null
    );
  }

  /**
   * Handles Article / Reading lectures by scrolling, waiting for Udemy's auto-tick,
   * explicitly marking complete if needed, and advancing only once completion is confirmed.
   */
  ns.handleArticleLecture = function handleArticleLecture() {
    const now = Date.now();
    const st = ns.state;
    const elapsed = now - st.itemEnteredAt;

    if (elapsed < 2500) {
      ns.updateStatus("Loading lecture content...");
      return;
    }

    const currentItem = ns.getCurrentSidebarItem();

    if (ns.settings.skipCompleted && currentItem && ns.isItemCompleted(currentItem)) {
      ns.advanceToNextItem("Article already completed");
      return;
    }

    if (!ns.settings.autoCompleteArticles) {
      ns.updateStatus("Paused on Article (auto-complete disabled)");
      return;
    }

    // Step 1: Scroll reading container progressively so Udemy records read progress
    if (st.articleScrollStep < 2) {
      const scroller = findArticleScrollContainer();
      if (scroller && scroller.scrollHeight > scroller.clientHeight) {
        const targetTop =
          st.articleScrollStep === 0
            ? Math.floor(scroller.scrollHeight * 0.5)
            : scroller.scrollHeight;
        scroller.scrollTo({ top: targetTop, behavior: "smooth" });
      }
      st.articleScrollStep += 1;
      ns.updateStatus("Reading article...");
      return;
    }

    // Step 2: If sidebar confirms completion tick, count and advance
    if (currentItem && ns.isItemCompleted(currentItem)) {
      if (!st.articleCounted) {
        st.articleCounted = true;
        ns.incrementStat("articles");
      }
      ns.advanceToNextItem("Article completed");
      return;
    }

    // Step 3: Wait up to ~6s for Udemy to auto-mark complete; then click Mark Complete / checkbox
    if (elapsed < 6000) {
      ns.updateStatus("Waiting for article tick...");
      return;
    }

    if (!st.articleCompleteClicked) {
      const markBtn = findMarkAsCompleteButton();
      if (markBtn) {
        st.articleCompleteClicked = true;
        markBtn.click();
        ns.updateStatus("Marked article complete, verifying...");
        return;
      }

      if (currentItem && ns.toggleItemCompletedCheckbox(currentItem)) {
        st.articleCompleteClicked = true;
        ns.updateStatus("Ticking article checkbox...");
        return;
      }
    }

    // Step 4: Safety timeout after 22s if sidebar item could not be verified (e.g. collapsed section)
    if (elapsed >= 22000) {
      if (!st.articleCounted) {
        st.articleCounted = true;
        ns.incrementStat("articles");
      }
      ns.advanceToNextItem("Article done");
      return;
    }

    ns.updateStatus("Verifying article completion...");
  };
})();
