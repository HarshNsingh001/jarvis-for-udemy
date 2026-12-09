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

  function completeAndAdvance(reason) {
    const st = ns.state;
    if (!st.articleCounted) {
      st.articleCounted = true;
      ns.incrementStat("articles");
    }
    ns.advanceToNextItem(reason);
  }

  /**
   * Handles Article / Reading lectures by scrolling, waiting for Udemy's auto-tick,
   * explicitly marking complete if needed, and advancing as soon as the tick is verified.
   */
  ns.handleArticleLecture = function handleArticleLecture() {
    const now = Date.now();
    const st = ns.state;
    const elapsed = now - st.itemEnteredAt;

    // If a video player container is currently mounting, wait before treating as an article
    const hasVideoPlayerShell = Boolean(
      document.querySelector(
        '[data-purpose*="video-player"], [class*="video-player--"], .shaka-video-container'
      )
    );
    if (hasVideoPlayerShell && elapsed < 6500) {
      ns.updateStatus("Waiting for video player...");
      return;
    }

    if (elapsed < 2200) {
      ns.updateStatus("Loading lecture content...");
      return;
    }

    const currentItem = ns.getCurrentSidebarItem();

    // Advance immediately once the sidebar item is ticked (either already or by Udemy auto-tick)
    if (currentItem && ns.isItemCompleted(currentItem)) {
      if (ns.settings.skipCompleted && st.articleScrollStep === 0 && !st.articleCompleteClicked) {
        ns.advanceToNextItem("Article already completed");
      } else {
        completeAndAdvance("Article completed");
      }
      return;
    }

    if (!ns.settings.autoCompleteArticles) {
      ns.updateStatus("Paused on Article (auto-complete disabled)");
      return;
    }

    // Step 1: Scroll reading container down so scroll-based completion fires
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

    // Step 2: Wait briefly (~5.5s total) for Udemy to auto-mark complete
    if (elapsed < 5500) {
      ns.updateStatus("Waiting for article tick...");
      return;
    }

    // Step 3: Trigger "Mark as complete" button or sidebar checkbox once
    if (!st.articleCompleteClicked) {
      st.articleCompleteClicked = true;
      st.articleMarkedAt = now;

      const markBtn = findMarkAsCompleteButton();
      if (markBtn) {
        markBtn.click();
        ns.updateStatus("Marked article complete...");
        return;
      }

      if (currentItem && ns.toggleItemCompletedCheckbox(currentItem)) {
        ns.updateStatus("Ticking article checkbox...");
        return;
      }
    }

    // Step 4: After marking complete, verify tick for up to 3.5s (or 14s total cap) then advance
    const markedAge = st.articleMarkedAt ? now - st.articleMarkedAt : 0;
    if ((st.articleCompleteClicked && markedAge >= 3500) || elapsed >= 14000) {
      completeAndAdvance("Article completed");
      return;
    }

    ns.updateStatus("Verifying article completion...");
  };
})();
