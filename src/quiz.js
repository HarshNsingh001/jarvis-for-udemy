(() => {
  "use strict";

  const ns = globalThis.__JarvisUdemy;

  ns.isQuizPage = function isQuizPage() {
    const path = location.pathname.toLowerCase();
    if (path.includes("/learn/quiz") || path.includes("/learn/practice")) {
      return true;
    }
    if (!ns.getActiveVideo()) {
      const quizMarkers = document.querySelector(
        '[data-purpose="quiz-start-button"], [data-purpose="start-or-resume-quiz"], [data-purpose="skip-question-button"], [data-purpose="check-answer-button"], [data-purpose="practice-test-intro"], form[class*="mc-quiz"]'
      );
      if (quizMarkers) return true;
    }
    return false;
  };

  ns.isLabOrExercisePage = function isLabOrExercisePage() {
    const path = location.pathname.toLowerCase();
    if (
      path.includes("/learn/lab") ||
      path.includes("/learn/coding-exercise") ||
      path.includes("/learn/assignment") ||
      path.includes("/learn/assessment") ||
      path.includes("/learn/role-play")
    ) {
      return true;
    }
    if (!ns.getActiveVideo()) {
      const labMarkers = document.querySelector(
        '[data-purpose="coding-exercise-container"], [data-purpose="lab-container"], [data-purpose="launch-lab-button"]'
      );
      if (labMarkers) return true;
    }
    return false;
  };

  function findOptionContainer(inp) {
    if (!inp) return null;
    const root = inp.getRootNode && inp.getRootNode();
    if (root && root.host) {
      const host = root.host;
      const hostLabel =
        host.closest("label") ||
        host.closest('[data-purpose*="answer"]') ||
        host.closest('[class*="mc-quiz-answer"]') ||
        host.parentElement;
      if (hostLabel && (hostLabel.textContent || "").trim().length > 0) {
        return hostLabel;
      }
      return host;
    }
    const doc = inp.ownerDocument || document;
    const byClosestLabel = inp.closest("label");
    if (byClosestLabel) return byClosestLabel;
    if (inp.id) {
      const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(inp.id) : inp.id;
      const byFor = doc.querySelector(`label[for="${escaped}"]`);
      if (byFor) return byFor;
    }
    return (
      inp.closest('[data-purpose*="answer"]') ||
      inp.closest('[class*="mc-quiz-answer"]') ||
      inp.closest('[class*="toggle-input"]') ||
      inp.closest("li") ||
      inp.parentElement
    );
  }

  function extractQuizQuestion() {
    const docs = ns.getQuizDocuments();
    let rawInputs = [];
    let activeDoc = document;
    let diagReject = "";

    for (const doc of docs) {
      const allQuizType = ns.queryAllDeep(doc, 'input[type="radio"], input[type="checkbox"]');
      const found = allQuizType.filter((inp) => {
        if (ns.isInsideSidebarOrHud(inp)) return false;
        if (
          inp.closest(
            'aside, [data-purpose="course-curriculum"], [data-purpose="sidebar-content"], [class*="course-content--"], [class*="section--"]'
          )
        ) {
          return false;
        }
        const container = findOptionContainer(inp);
        if (!container || ns.isInsideSidebarOrHud(container)) {
          diagReject = "no-cont";
          return false;
        }
        const vis =
          ns.isVisible(inp) || ns.isVisible(container) || ns.isVisible(container.parentElement);
        if (!vis) {
          diagReject = `hid:${container.tagName}`;
          return false;
        }
        const txt = (
          container.textContent ||
          (container.parentElement && container.parentElement.textContent) ||
          ""
        ).trim();
        if (!txt) {
          diagReject = `empty:${container.tagName}`;
          return false;
        }
        return true;
      });
      if (found.length > 0) {
        rawInputs = found;
        activeDoc = doc;
        break;
      }
    }

    let options = [];
    let rootRef = null;

    if (rawInputs.length > 0) {
      rootRef = rawInputs[0];
      options = rawInputs.map((input, index) => {
        let clickTarget = findOptionContainer(input) || input;
        if (!(clickTarget.textContent || "").trim() && clickTarget.parentElement) {
          clickTarget = clickTarget.parentElement;
        }

        const bodyEl =
          clickTarget.querySelector('[data-purpose="answer-body"]') ||
          clickTarget.querySelector('[class*="answer-body"]') ||
          clickTarget.querySelector("p");

        const fullRaw = (clickTarget ? clickTarget.textContent : "") || "";
        const cleanRaw = (bodyEl ? bodyEl.textContent : fullRaw)
          .replace(/\b(Try again|Correct|Explain this further)\b/gi, "")
          .replace(/\s+/g, " ")
          .trim();

        const isWrong =
          Boolean(input.disabled) ||
          /\bTry again\b/i.test(fullRaw) ||
          Boolean(clickTarget.querySelector('[data-purpose*="incorrect"]'));

        return {
          index,
          input,
          clickTarget,
          text: cleanRaw,
          checked: Boolean(input.checked),
          disabled: Boolean(input.disabled),
          isWrong,
          isMulti: input.type === "checkbox"
        };
      });
    } else {
      let labelOptions = [];
      let allLabelsCount = 0;
      let labelRichCount = 0;
      let labelVisCount = 0;

      for (const doc of docs) {
        const allLabels = ns.queryAllDeep(doc, "label");
        allLabelsCount += allLabels.length;
        const foundLabels = allLabels.filter((lbl) => {
          if (ns.isInsideSidebarOrHud(lbl)) return false;
          const richEl = lbl.querySelector('[data-purpose*="rich-text-viewer"], [class*="answer"]');
          const hasRichOrQuiz =
            Boolean(richEl) || Boolean(lbl.closest('form, [class*="mc-quiz"]'));
          if (!hasRichOrQuiz) return false;
          labelRichCount += 1;
          const vis =
            ns.isVisible(lbl) || ns.isVisible(richEl) || ns.isVisible(lbl.firstElementChild);
          if (!vis) return false;
          labelVisCount += 1;
          return (lbl.innerText || lbl.textContent || "").trim().length > 0;
        });
        if (foundLabels.length > 0) {
          labelOptions = foundLabels;
          activeDoc = doc;
          break;
        }
      }

      if (labelOptions.length > 0) {
        rootRef = labelOptions[0];
        options = labelOptions.map((lbl, index) => {
          const forId = lbl.getAttribute("for");
          const innerInp =
            lbl.querySelector("input") ||
            (forId && lbl.ownerDocument ? lbl.ownerDocument.getElementById(forId) : null);
          const bodyEl =
            lbl.querySelector('[data-purpose*="rich-text-viewer"]') ||
            lbl.querySelector('[data-purpose="answer-body"]') ||
            lbl.querySelector('[class*="answer-body"]') ||
            lbl.querySelector("p");

          const fullRaw = (lbl.innerText || lbl.textContent || "") + "";
          const cleanRaw = (bodyEl ? bodyEl.innerText || bodyEl.textContent : fullRaw)
            .replace(/\b(Try again|Correct|Explain this further)\b/gi, "")
            .replace(/\s+/g, " ")
            .trim();

          const isDisabled = innerInp
            ? Boolean(innerInp.disabled)
            : lbl.getAttribute("aria-disabled") === "true";
          const isChecked = innerInp
            ? Boolean(innerInp.checked)
            : lbl.getAttribute("aria-checked") === "true";
          const isWrong = isDisabled || /\bTry again\b/i.test(fullRaw);

          return {
            index,
            input: innerInp || lbl,
            clickTarget: lbl,
            text: cleanRaw,
            checked: isChecked,
            disabled: isDisabled,
            isWrong,
            isMulti: innerInp ? innerInp.type === "checkbox" : false
          };
        });
      } else {
        let ariaOptions = [];
        for (const doc of docs) {
          const foundAria = ns
            .queryAllDeep(doc, '[role="radio"], [role="checkbox"], [data-purpose="answer"]')
            .filter((el) => {
              if (ns.isInsideSidebarOrHud(el)) return false;
              if (!ns.isVisible(el)) return false;
              if (el.closest('[role="tablist"], [role="menubar"], nav')) return false;
              return (el.textContent || "").trim().length > 0;
            });
          if (foundAria.length > 0) {
            ariaOptions = foundAria;
            activeDoc = doc;
            break;
          }
        }

        if (ariaOptions.length === 0) {
          extractQuizQuestion.lastDiag =
            diagReject || `l:${allLabelsCount}/${labelRichCount}/${labelVisCount}`;
          return null;
        }

        rootRef = ariaOptions[0];
        options = ariaOptions.map((el, index) => {
          const fullRaw = el.textContent || "";
          const cleanRaw = fullRaw
            .replace(/\b(Try again|Correct|Explain this further)\b/gi, "")
            .replace(/\s+/g, " ")
            .trim();
          const isDisabled = el.getAttribute("aria-disabled") === "true";
          const isWrong = isDisabled || /\bTry again\b/i.test(fullRaw);
          return {
            index,
            input: el,
            clickTarget: el,
            text: cleanRaw,
            checked: el.getAttribute("aria-checked") === "true",
            disabled: isDisabled,
            isWrong,
            isMulti: el.getAttribute("role") === "checkbox"
          };
        });
      }
    }

    const promptEl =
      activeDoc.querySelector('[data-purpose="question-prompt"]') ||
      activeDoc.querySelector('[id*="question-prompt"]') ||
      activeDoc.querySelector('[class*="question-prompt"]');

    let questionText = promptEl ? promptEl.textContent.replace(/\s+/g, " ").trim() : "";

    if (!questionText && rootRef) {
      const formRoot =
        rootRef.closest('form[class*="mc-quiz"]') ||
        rootRef.closest("form") ||
        rootRef.closest("main") ||
        activeDoc.body;
      const promptRich = Array.from(
        formRoot.querySelectorAll('[data-purpose*="rich-text-viewer"], h1, h2, h3, p')
      ).filter(
        (el) =>
          !ns.isInsideSidebarOrHud(el) &&
          !el.closest("label") &&
          !el.closest("ul, ol") &&
          !el.closest("button")
      );
      if (promptRich.length > 0) {
        const topPrompt = promptRich.filter(
          (el) => !promptRich.some((other) => other !== el && other.contains(el))
        );
        questionText = topPrompt
          .slice(0, 4)
          .map((el) => (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join(" ");
      }
    }

    const multiSelect = options.some((o) => o.isMulti);
    const sig = questionText || options.map((o) => o.text).join("|");

    return { questionText, options, multiSelect, sig };
  }

  function selectQuizOptions(options, indices, multiSelect) {
    const wanted = new Set(indices);
    if (multiSelect) {
      for (const opt of options) {
        if (opt.disabled) continue;
        const shouldBeChecked = wanted.has(opt.index);
        if (Boolean(opt.checked) !== shouldBeChecked) {
          opt.clickTarget.click();
        }
      }
    } else if (indices.length > 0) {
      const target = options[indices[0]];
      if (target && !target.disabled && !target.checked) {
        target.clickTarget.click();
      }
    }
  }

  function pickNextUntriedIndex(options, sig) {
    const wrongSet = ns.state.quizWrongIndices.get(sig) || new Set();
    const candidate = options.find((o) => !o.disabled && !o.isWrong && !wrongSet.has(o.index));
    if (candidate) return candidate.index;
    const enabled = options.find((o) => !o.disabled);
    return enabled ? enabled.index : 0;
  }

  function findCheckAnswerButton(requireEnabled) {
    const byText = ns.findQuizButton([], /^Check answer\b/i, requireEnabled);
    if (byText) return byText;
    // Non-English UI fallback when Udemy uses data-purpose="next-question-button" for Check Answer
    const skipBtn = ns.findQuizButton(["skip-question-button"], null, false);
    if (skipBtn) {
      const primary = ns.findQuizButton(["next-question-button"], null, requireEnabled);
      if (primary && !document.querySelector('[data-purpose*="correct"], [class*="correct-response"]')) {
        return primary;
      }
    }
    return null;
  }

  function requestGeminiSolution({ questionText, options, multiSelect, sig, onSolved, onFallback }) {
    const st = ns.state;
    if (!ns.settings.geminiApiKey || !ns.settings.geminiApiKey.trim()) {
      ns.updateStatus("Add Gemini API key in popup!");
      return;
    }

    st.quizAiPending = true;
    st.quizAiPendingSince = Date.now();
    st.quizAiAskedSigs.add(sig);
    const itemKeyAtCall = st.currentItemKey;
    ns.updateStatus("Asking Gemini...");

    chrome.runtime.sendMessage(
      {
        type: "SOLVE_QUIZ",
        payload: {
          apiKey: ns.settings.geminiApiKey,
          model: ns.settings.geminiModel || "gemini-2.5-flash",
          question: questionText,
          options: options.map((o) => o.text),
          multiSelect
        }
      },
      (res) => {
        st.quizAiPending = false;
        st.quizAiPendingSince = 0;
        if (
          !ns.settings.enabled ||
          !ns.isContextValid() ||
          ns.getItemKeyFromUrl() !== itemKeyAtCall
        ) {
          return;
        }
        if (chrome.runtime.lastError || !res || !res.ok) {
          const errMsg =
            (chrome.runtime.lastError && chrome.runtime.lastError.message) ||
            (res && res.error) ||
            "Gemini failed";
          console.warn("[Jarvis for Udemy] Gemini error:", errMsg);

          if (/api key|permission|unauthorized|401|403/i.test(errMsg)) {
            ns.updateStatus(`Gemini key error: ${errMsg.slice(0, 48)}`);
            ns.safeStorageSet({
              enabled: false,
              lastStatus: `Gemini error: ${errMsg}`
            });
            return;
          }
          onFallback(errMsg, itemKeyAtCall);
          return;
        }
        onSolved(res.selectedIndices, itemKeyAtCall);
      }
    );
  }

  function markQuizCompletedStat() {
    if (!ns.state.quizCounted) {
      ns.state.quizCounted = true;
      ns.incrementStat("quizzes");
    }
  }

  ns.handleQuizPage = function handleQuizPage() {
    const now = Date.now();
    const st = ns.state;

    if (st.quizAiPending) {
      if (now - st.quizAiPendingSince > 20000) {
        st.quizAiPending = false;
        st.quizAiPendingSince = 0;
        ns.updateStatus("Gemini timed out -> retrying");
      } else {
        ns.updateStatus("Asking Gemini for quiz answer...");
        return;
      }
    }
    if (now - st.quizActionAt < 900) return;

    if (ns.settings.skipCompleted && !st.quizFinishedOnItem) {
      const currentItem = ns.getCurrentSidebarItem();
      const retakeBtn = ns.findQuizButton(["retake-quiz-button"], /^Retake quiz\b/i);
      if ((currentItem && ns.isItemCompleted(currentItem)) || retakeBtn) {
        st.quizFinishedOnItem = true;
        ns.advanceToNextItem("Quiz completed");
        return;
      }
    }

    // Handle confirmation modal if finishing an exam / practice test
    const modalEl = document.querySelector('[role="dialog"], [class*="modal"]');
    if (modalEl && ns.isVisible(modalEl)) {
      const modalTxt = (modalEl.innerText || modalEl.textContent || "").replace(/\s+/g, " ").trim();
      const progressNow = ns.getExamProgress();
      const stillRemaining =
        /\bremaining\b/i.test(modalTxt) ||
        (progressNow !== null && progressNow.current < progressNow.total);

      if (stillRemaining && !st.quizFinishedOnItem) {
        const cancelBtn = Array.from(modalEl.querySelectorAll("button, [role='button']")).find(
          (b) =>
            ns.isButtonEnabled(b) && /^Cancel\b/i.test((b.innerText || b.textContent || "").trim())
        );
        if (cancelBtn) {
          st.quizActionAt = now;
          cancelBtn.click();
          ns.updateStatus("Cancelled premature finish modal");
          return;
        }
      }

      if (st.quizFinishedOnItem) {
        const confirmFinishBtn = Array.from(
          modalEl.querySelectorAll("button, [role='button']")
        ).find(
          (b) =>
            ns.isButtonEnabled(b) &&
            /^(Yes, finish|Confirm|Submit test|Finish test)\b/i.test(
              (b.innerText || b.textContent || "").trim()
            )
        );
        if (confirmFinishBtn) {
          st.quizActionAt = now;
          markQuizCompletedStat();
          confirmFinishBtn.click();
          ns.updateStatus("Submitting test...");
          return;
        }
      }
    }

    const quizData = extractQuizQuestion();

    if (!quizData) {
      if (!st.quizFinishedOnItem) {
        const startBtn = ns.findQuizButton(
          ["quiz-start-button", "resume-quiz-button", "start-or-resume-quiz"],
          /\b(Start quiz|Resume quiz|Begin test|Start test|Resume test|Continue quiz|Continue test)\b/i
        );
        if (
          startBtn &&
          !/skip|take a quiz/i.test(ns.getElementTextVariants(startBtn).join(" "))
        ) {
          st.quizActionAt = now;
          startBtn.click();
          ns.updateStatus("Starting quiz...");
          return;
        }

        // Practice Test intro screen ("Choose test mode to begin test"): pick Exam mode automatically
        const examModeBtn =
          ns.findQuizButton(["exam-mode-button", "exam-mode"], /^Exam mode\b/i) ||
          (() => {
            const scopeRoot = ns.getQuizScopeRoot(document);
            const candidates = ns.queryAllDeep(
              scopeRoot,
              'button, a, [role="button"], [tabindex="0"], [data-purpose*="exam"]'
            );
            return (
              candidates.find((el) => {
                if (ns.isInsideSidebarOrHud(el) || !ns.isButtonEnabled(el)) return false;
                const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
                return (
                  txt.length > 0 &&
                  txt.length < 300 &&
                  (/^Exam mode\b/i.test(txt) ||
                    (/\bExam mode\b/i.test(txt) && !/\bPractice mode\b/i.test(txt)))
                );
              }) || null
            );
          })();

        if (examModeBtn) {
          st.quizActionAt = now;
          examModeBtn.scrollIntoView({ block: "center" });
          examModeBtn.click();
          ns.updateStatus("Selecting Exam mode...");
          return;
        }
      }

      const seeResultsBtn = ns.findQuizButton(["see-results-button"], /^See results\b/i);
      if (seeResultsBtn) {
        st.quizFinishedOnItem = true;
        st.quizActionAt = now;
        markQuizCompletedStat();
        seeResultsBtn.click();
        ns.updateStatus("Opening quiz results...");
        return;
      }

      const continueBtn = ns.findQuizButton(
        ["continue-button"],
        /^(Continue|Next lecture|Next item)\b/i
      );
      if (continueBtn) {
        st.quizFinishedOnItem = true;
        st.quizActionAt = now;
        markQuizCompletedStat();
        if (ns.settings.skipCompleted) {
          ns.advanceToNextItem("Quiz completed");
        } else {
          continueBtn.click();
          ns.updateStatus("Quiz completed -> Continuing...");
        }
        return;
      }

      const resultsMarker = document.querySelector(
        '[data-purpose*="quiz-result"], [data-purpose*="practice-test-result"]'
      );
      if ((resultsMarker || st.quizFinishedOnItem) && now - st.quizActionAt >= 2500) {
        st.quizFinishedOnItem = true;
        markQuizCompletedStat();
        ns.advanceToNextItem("Quiz completed");
        return;
      }

      if (now - st.itemEnteredAt > 4000) {
        ns.updateStatus("Waiting for quiz UI...");
      } else {
        ns.updateStatus("Loading quiz...");
      }
      return;
    }

    const { questionText, options, multiSelect, sig } = quizData;
    if (sig !== st.quizLastSig) {
      st.quizLastSig = sig;
    }

    const checkAnswerBtnAny = findCheckAnswerButton(false);
    const checkAnswerBtnEnabled = findCheckAnswerButton(true);
    const nextQuestionBtn = ns.findQuizButton(
      [],
      /^(Next|Next question|See results)\b/i,
      true
    );
    const finishTestBtn = ns.findQuizButton(
      ["finish-test-button"],
      /^(Finish test|Submit test)\b/i,
      true
    );

    if (
      !checkAnswerBtnAny &&
      nextQuestionBtn &&
      (options.some((o) => o.checked) || st.quizCheckedSigs.has(sig))
    ) {
      st.quizActionAt = now;
      if (/see results/i.test(nextQuestionBtn.textContent || "")) {
        st.quizFinishedOnItem = true;
        markQuizCompletedStat();
      }
      nextQuestionBtn.click();
      ns.updateStatus("Moving to next question...");
      return;
    }

    // Case A: Standard Udemy Quiz with "Check answer" flow
    if (checkAnswerBtnAny) {
      if (nextQuestionBtn) {
        st.quizActionAt = now;
        if (/see results/i.test(nextQuestionBtn.textContent || "")) {
          st.quizFinishedOnItem = true;
          markQuizCompletedStat();
        }
        nextQuestionBtn.click();
        ns.updateStatus("Moving to next question...");
        return;
      }

      if (st.quizCheckedSigs.has(sig)) {
        const wrongSet = st.quizWrongIndices.get(sig) || new Set();
        options.forEach((o) => {
          if (o.checked) wrongSet.add(o.index);
        });
        st.quizWrongIndices.set(sig, wrongSet);
        st.quizCheckedSigs.delete(sig);
      } else if (checkAnswerBtnEnabled && options.some((o) => o.checked)) {
        st.quizActionAt = now;
        st.quizCheckedSigs.add(sig);
        checkAnswerBtnEnabled.click();
        ns.updateStatus("Checking answer...");
        return;
      }

      if (ns.settings.quizMode === "ai" && !st.quizAiAskedSigs.has(sig)) {
        requestGeminiSolution({
          questionText,
          options,
          multiSelect,
          sig,
          onSolved: (selectedIndices, itemKeyAtCall) => {
            selectQuizOptions(options, selectedIndices, multiSelect);
            st.quizActionAt = Date.now();
            ns.updateStatus(`Gemini picked #${selectedIndices.map((i) => i + 1).join(",")}`);
            setTimeout(() => {
              if (
                !ns.settings.enabled ||
                !ns.isContextValid() ||
                ns.getItemKeyFromUrl() !== itemKeyAtCall
              ) {
                return;
              }
              const btn = findCheckAnswerButton(true);
              if (btn) {
                st.quizCheckedSigs.add(sig);
                btn.click();
              }
            }, 350);
          },
          onFallback: (errMsg, itemKeyAtCall) => {
            const fallbackIdx = pickNextUntriedIndex(options, sig);
            selectQuizOptions(options, [fallbackIdx], multiSelect);
            st.quizActionAt = Date.now();
            setTimeout(() => {
              if (
                !ns.settings.enabled ||
                !ns.isContextValid() ||
                ns.getItemKeyFromUrl() !== itemKeyAtCall
              ) {
                return;
              }
              const btn = findCheckAnswerButton(true);
              if (btn) {
                st.quizCheckedSigs.add(sig);
                btn.click();
              }
            }, 350);
            ns.updateStatus(`Gemini err (${errMsg.slice(0, 28)}) -> fallback`);
          }
        });
        return;
      }

      const nextIdx = pickNextUntriedIndex(options, sig);
      selectQuizOptions(options, [nextIdx], multiSelect);
      st.quizActionAt = now;
      ns.updateStatus(`Trying option #${nextIdx + 1}...`);
      const itemKeyAtCall = st.currentItemKey;
      setTimeout(() => {
        if (!ns.settings.enabled || !ns.isContextValid() || ns.getItemKeyFromUrl() !== itemKeyAtCall) {
          return;
        }
        const btn = findCheckAnswerButton(true);
        if (btn) {
          st.quizCheckedSigs.add(sig);
          btn.click();
        }
      }, 300);
      return;
    }

    // Case B: Practice Test / Exam Mode flow (no "Check answer" button; "Next" until final question)
    if (st.quizCheckedSigs.has(sig)) {
      const progress = ns.getExamProgress();
      const isLastQuestion = progress !== null && progress.current >= progress.total;

      if (nextQuestionBtn) {
        st.quizActionAt = now;
        nextQuestionBtn.click();
        ns.updateStatus(
          progress ? `Next question (${progress.current}/${progress.total})...` : "Moving next..."
        );
        return;
      }

      if (finishTestBtn && isLastQuestion && options.some((o) => o.checked)) {
        st.quizActionAt = now;
        st.quizFinishedOnItem = true;
        markQuizCompletedStat();
        finishTestBtn.click();
        ns.updateStatus(`Finishing test (${progress.current}/${progress.total})...`);
        return;
      }

      ns.updateStatus(
        progress
          ? `Waiting for Next (${progress.current}/${progress.total})...`
          : "Waiting for Next button..."
      );
      return;
    }

    if (ns.settings.quizMode === "ai" && !st.quizAiAskedSigs.has(sig)) {
      requestGeminiSolution({
        questionText,
        options,
        multiSelect,
        sig,
        onSolved: (selectedIndices) => {
          selectQuizOptions(options, selectedIndices, multiSelect);
          st.quizCheckedSigs.add(sig);
          st.quizActionAt = Date.now();
          ns.updateStatus(`Gemini picked #${selectedIndices.map((i) => i + 1).join(",")}`);
        },
        onFallback: (errMsg) => {
          selectQuizOptions(options, [0], multiSelect);
          st.quizCheckedSigs.add(sig);
          st.quizActionAt = Date.now();
          ns.updateStatus(`Gemini err (${errMsg.slice(0, 28)}) -> opt #1`);
        }
      });
      return;
    }

    selectQuizOptions(options, [0], multiSelect);
    st.quizCheckedSigs.add(sig);
    st.quizActionAt = now;
    ns.updateStatus("Selected option #1...");
  };
})();
