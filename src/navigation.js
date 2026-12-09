(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  ns.ensureSidebarOpen = function ensureSidebarOpen() {
    if (ns.getSidebarItems().length > 0) return true;

    const openBtn = document.querySelector(
      '[data-purpose="open-course-content"], button[aria-label*="Course content" i], button[aria-label*="Open course content" i]'
    );
    if (openBtn && ns.isVisible(openBtn)) {
      openBtn.click();
      return false;
    }

    // Narrow / split-screen layout renders "Course content" as a tab below the viewer
    const tabs = Array.from(document.querySelectorAll('[role="tab"], button'));
    const courseContentTab = tabs.find(
      (el) =>
        ns.isVisible(el) &&
        el.textContent &&
        el.textContent.trim().toLowerCase() === "course content"
    );
    if (courseContentTab && courseContentTab.getAttribute("aria-selected") !== "true") {
      courseContentTab.click();
      return false;
    }

    return false;
  };

  ns.getSidebarItems = function getSidebarItems() {
    const container = ns.getSidebarContainer() || document;
    let candidates = Array.from(container.querySelectorAll('[data-purpose^="curriculum-item-"]')).filter(
      (el) => /^curriculum-item-\d+/i.test(el.getAttribute("data-purpose") || "")
    );

    if (candidates.length === 0) {
      candidates = Array.from(
        container.querySelectorAll('[class*="curriculum-item-link--curriculum-item"]')
      );
    }

    const topLevel = candidates.filter((el) => {
      return !candidates.some((other) => other !== el && other.contains(el));
    });

    return topLevel.filter((el) => ns.isVisible(el));
  };

  ns.getItemTitle = function getItemTitle(itemEl) {
    if (!itemEl) return "";
    const titleEl =
      itemEl.querySelector('[data-purpose="item-title"]') ||
      itemEl.querySelector('[class*="curriculum-item-link--curriculum-item-title"]') ||
      itemEl.querySelector("span, a");
    const raw = (titleEl ? titleEl.textContent : itemEl.textContent) || "";
    return raw.replace(/\s+/g, " ").trim();
  };

  ns.isItemCompleted = function isItemCompleted(itemEl) {
    if (!itemEl) return false;
    const cb = itemEl.querySelector('input[type="checkbox"]');
    if (cb) return Boolean(cb.checked);
    const ariaChecked = itemEl.querySelector('[role="checkbox"][aria-checked="true"]');
    if (ariaChecked) return true;
    const svgCompleted = itemEl.querySelector(
      '[data-purpose*="completed"], svg[aria-label*="completed" i], [aria-label*="completed" i]'
    );
    return Boolean(svgCompleted);
  };

  ns.toggleItemCompletedCheckbox = function toggleItemCompletedCheckbox(itemEl) {
    if (!itemEl || ns.isItemCompleted(itemEl)) return false;
    const cb = itemEl.querySelector('input[type="checkbox"]');
    if (cb) {
      const label = cb.closest("label") || cb;
      label.scrollIntoView({ block: "nearest" });
      label.click();
      return true;
    }
    const roleCb = itemEl.querySelector('[role="checkbox"]');
    if (roleCb) {
      roleCb.scrollIntoView({ block: "nearest" });
      roleCb.click();
      return true;
    }
    return false;
  };

  ns.isItemCurrent = function isItemCurrent(itemEl) {
    if (!itemEl) return false;
    if (itemEl.getAttribute("aria-current") === "true") return true;
    if (itemEl.querySelector('[aria-current="true"], [aria-current="page"]')) return true;

    const classStr = typeof itemEl.className === "string" ? itemEl.className : "";
    if (classStr.includes("is-current")) return true;
    if (itemEl.querySelector('[class*="is-current"]')) return true;

    const idMatch = location.pathname.match(
      /\/(?:lecture|quiz|practice|lab|coding-exercise|assignment)\/(\d+)/i
    );
    if (idMatch) {
      const id = idMatch[1];
      const link = itemEl.querySelector(`a[href*="${id}"]`);
      if (link) return true;
    }

    return false;
  };

  ns.getCurrentSidebarItem = function getCurrentSidebarItem() {
    const items = ns.getSidebarItems();
    const direct = items.find((el) => ns.isItemCurrent(el));
    if (direct) return direct;

    // Fallback: match active lecture heading on page against sidebar item title
    const heading = document.querySelector(
      '[data-purpose="lecture-title"], [class*="lecture-view--title"], main h1, h1'
    );
    const headingTxt = heading
      ? (heading.innerText || heading.textContent || "").replace(/\s+/g, " ").trim().toLowerCase()
      : "";
    if (headingTxt && headingTxt.length > 3) {
      return (
        items.find((el) => ns.getItemTitle(el).toLowerCase().includes(headingTxt)) || null
      );
    }
    return null;
  };

  ns.shouldPreSkipSidebarItem = function shouldPreSkipSidebarItem(itemEl) {
    const title = ns.getItemTitle(itemEl);
    const purpose = (itemEl.getAttribute("data-purpose") || "").toLowerCase();

    if (ns.settings.quizMode === "skip") {
      if (
        purpose.includes("quiz") ||
        purpose.includes("practice") ||
        /^(Quiz|Practice Test)\b/i.test(title)
      ) {
        return "quiz";
      }
    }

    if (ns.settings.skipLab) {
      if (
        purpose.includes("lab") ||
        purpose.includes("coding-exercise") ||
        purpose.includes("assignment") ||
        /^(Lab|Coding Exercise|Assignment|Role Play)\b/i.test(title)
      ) {
        return "lab";
      }
    }

    if (ns.settings.skipCompleted && ns.isItemCompleted(itemEl)) {
      return "completed";
    }

    return null;
  };

  ns.clickSidebarItem = function clickSidebarItem(itemEl) {
    if (!itemEl) return false;

    const link = itemEl.querySelector("a[href]");
    if (link) {
      link.scrollIntoView({ block: "nearest" });
      link.click();
      return true;
    }

    const titleTarget =
      itemEl.querySelector('[data-purpose="item-title"]') ||
      itemEl.querySelector('[class*="curriculum-item-link--curriculum-item-title-content"]') ||
      itemEl.querySelector('[class*="curriculum-item-link--item-container"]');

    const interactiveAncestor = titleTarget
      ? titleTarget.closest('a[href], button, [role="button"], [tabindex="0"]')
      : null;

    if (interactiveAncestor && !interactiveAncestor.querySelector('input[type="checkbox"]')) {
      interactiveAncestor.scrollIntoView({ block: "nearest" });
      interactiveAncestor.click();
      return true;
    }

    if (titleTarget) {
      titleTarget.scrollIntoView({ block: "nearest" });
      titleTarget.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      return true;
    }

    const buttons = Array.from(itemEl.querySelectorAll('button, [role="button"], [tabindex="0"]'));
    const safeBtn = buttons.find((b) => {
      const role = b.getAttribute("role") || "";
      const label = (b.getAttribute("aria-label") || b.textContent || "").toLowerCase();
      return (
        role !== "checkbox" &&
        !b.querySelector('input[type="checkbox"]') &&
        !label.includes("resources") &&
        !label.includes("download")
      );
    });

    if (safeBtn) {
      safeBtn.scrollIntoView({ block: "nearest" });
      safeBtn.click();
      return true;
    }

    itemEl.scrollIntoView({ block: "nearest" });
    itemEl.click();
    return true;
  };

  ns.expandNextCollapsedSection = function expandNextCollapsedSection(afterElement) {
    const now = Date.now();
    const st = ns.state;
    if (now - st.lastExpandedSectionAt < 1500) return false;

    const container = ns.getSidebarContainer() || document;
    const toggles = Array.from(container.querySelectorAll('[aria-expanded="false"]')).filter(
      (btn) => {
        if (!ns.isVisible(btn)) return false;
        if (ns.isInsideSidebarOrHud(btn) && btn.closest('[data-purpose^="curriculum-item-"]')) {
          return false;
        }
        if (st.hudHost && st.hudHost.contains(btn)) return false;
        const txt = (btn.textContent || "").toLowerCase();
        if (txt.includes("resources") || txt.includes("your progress")) return false;
        const isSection =
          /section\s+\d+/i.test(txt) ||
          Boolean(
            btn.closest(
              '[data-purpose^="section-panel-"], [class*="accordion-panel"], [class*="section--"]'
            )
          );
        if (!isSection) return false;

        if (ns.settings.skipCompleted) {
          const panel =
            btn.closest('[data-purpose^="section-panel-"], [class*="accordion-panel"]') || btn;
          const headerTxt = panel.innerText || btn.textContent || "";
          const ratio = ns.parseSectionRatio(headerTxt);
          if (ratio && ratio.done >= ratio.total) return false;
        }
        return true;
      }
    );

    if (toggles.length === 0) return false;

    let nextToggle = null;
    if (afterElement) {
      nextToggle = toggles.find((btn) =>
        Boolean(afterElement.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    } else {
      nextToggle = toggles[0];
    }

    if (nextToggle) {
      st.lastExpandedSectionAt = now;
      nextToggle.scrollIntoView({ block: "nearest" });
      nextToggle.click();
      return true;
    }

    return false;
  };

  ns.clickUdemyNextButton = function clickUdemyNextButton() {
    const directSelectors = [
      '[data-purpose="go-to-next"]',
      '[data-purpose="go-to-next-button"]',
      '[data-purpose="go-to-next-item"]',
      '[data-purpose="next-item"]',
      'a[aria-label*="Go to next" i]',
      'button[aria-label*="Go to next" i]',
      'a[aria-label*="Next lecture" i]',
      'button[aria-label*="Next lecture" i]',
      'a[aria-label*="Next item" i]',
      'button[aria-label*="Next item" i]',
      '[class*="go-to-next"]',
      '[class*="next-and-previous--next"]'
    ];

    for (const sel of directSelectors) {
      const candidates = Array.from(document.querySelectorAll(sel));
      const match = candidates.find(
        (el) => !ns.isInsideSidebarOrHud(el) && ns.isButtonEnabled(el)
      );
      if (match) {
        match.click();
        return true;
      }
    }
    return false;
  };

  ns.advanceToNextItem = function advanceToNextItem(reason) {
    const now = Date.now();
    const st = ns.state;
    if (now - st.lastNavigationAt < 1800) return;

    if (!ns.settings.skipCompleted && ns.clickUdemyNextButton()) {
      st.lastNavigationAt = now;
      ns.updateStatus(`${reason} -> Next item`);
      return;
    }

    ns.ensureSidebarOpen();
    const items = ns.getSidebarItems();

    if (items.length === 0) {
      const sidebar = ns.getSidebarContainer();
      if (sidebar && ns.isVisible(sidebar) && ns.expandNextCollapsedSection(null)) {
        st.lastNavigationAt = now;
        ns.updateStatus(`${reason} -> Expanding next section...`);
        return;
      }
      if (ns.clickUdemyNextButton()) {
        st.lastNavigationAt = now;
        ns.updateStatus(`${reason} -> Next item`);
      } else {
        ns.updateStatus(`${reason} -> Opening course sidebar...`);
      }
      return;
    }

    let currentIdx = items.findIndex((item) => ns.isItemCurrent(item));
    if (currentIdx !== -1) {
      st.lastVisitedIndex = currentIdx;
    }

    let startIdx = currentIdx >= 0 ? currentIdx + 1 : 0;

    if (currentIdx === -1) {
      const firstUncheckedIdx = ns.settings.skipCompleted
        ? items.findIndex((item) => !ns.isItemCompleted(item))
        : -1;
      if (firstUncheckedIdx !== -1) {
        startIdx = firstUncheckedIdx;
      } else if (st.lastVisitedIndex >= 0 && st.lastVisitedIndex < items.length) {
        currentIdx = st.lastVisitedIndex;
        startIdx = currentIdx + 1;
      }
    }

    for (let i = startIdx; i < items.length; i++) {
      const candidate = items[i];
      const title = ns.getItemTitle(candidate);
      if (ns.shouldPreSkipSidebarItem(candidate)) {
        continue;
      }

      const key = `${i}:${title}`;
      const attempts = st.navAttemptCounts.get(key) || 0;
      if (attempts >= 3) {
        continue;
      }

      st.lastNavigationAt = now;
      st.lastVisitedIndex = i;
      st.navAttemptCounts.set(key, attempts + 1);
      ns.clickSidebarItem(candidate);
      ns.updateStatus(`${reason} -> Opening: ${title.slice(0, 40)}`);
      return;
    }

    const anchorEl = currentIdx >= 0 ? items[currentIdx] : items[items.length - 1];
    if (
      ns.expandNextCollapsedSection(anchorEl) ||
      (currentIdx === -1 && ns.expandNextCollapsedSection(null))
    ) {
      st.lastNavigationAt = now;
      ns.updateStatus(`${reason} -> Expanding next section...`);
      return;
    }

    ns.updateStatus("Course complete! Paused.");
    ns.safeStorageSet({ enabled: false, lastStatus: "Course complete!" });
  };
})();
