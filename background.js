"use strict";

const DEFAULT_MODEL = "gemini-2.5-flash";

function extractJsonCandidates(text) {
  if (!text) return [];
  const cleaned = text
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  const results = [];
  try {
    results.push(JSON.parse(cleaned));
  } catch {
    // Scan balanced JSON objects in case response contains extra prose
    let depth = 0;
    let start = -1;
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (ch === "{") {
        if (depth === 0) start = i;
        depth += 1;
      } else if (ch === "}" && depth > 0) {
        depth -= 1;
        if (depth === 0 && start !== -1) {
          const slice = cleaned.slice(start, i + 1);
          try {
            results.push(JSON.parse(slice));
          } catch {
            // Ignore invalid fragment
          }
          start = -1;
        }
      }
    }
  }
  return results;
}

async function listAvailableFlashModels(apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
    apiKey.trim()
  )}`;
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data.models)) {
    return [];
  }

  const supported = data.models
    .filter(
      (m) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("generateContent") &&
        typeof m.name === "string"
    )
    .map((m) => m.name.replace(/^models\//, ""));

  const preferredOrder = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash"
  ];

  const sorted = [];
  for (const p of preferredOrder) {
    if (supported.includes(p)) sorted.push(p);
  }
  for (const m of supported) {
    if (!sorted.includes(m) && /flash/i.test(m) && !/embedding|tts|image|audio/i.test(m)) {
      sorted.push(m);
    }
  }
  for (const m of supported) {
    if (!sorted.includes(m) && /gemini/i.test(m) && !/embedding|tts|image|audio/i.test(m)) {
      sorted.push(m);
    }
  }
  return sorted;
}

async function callGeminiOnce({ apiKey, model, prompt, jsonMode = true }) {
  const chosenModel = (model || DEFAULT_MODEL).trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    chosenModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const body = {
    contents: [
      {
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.1
    }
  };

  if (jsonMode) {
    body.generationConfig.responseMimeType = "application/json";
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data && data.error && data.error.message) || `Gemini HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const parts =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts;

  // Exclude Gemini 2.5 thinking parts (`p.thought === true`) when extracting answer text
  const answerParts = Array.isArray(parts)
    ? parts.filter((p) => !p.thought && typeof p.text === "string")
    : [];
  const fallbackParts = Array.isArray(parts)
    ? parts.filter((p) => typeof p.text === "string")
    : [];

  const chosenParts = answerParts.length > 0 ? answerParts : fallbackParts;
  return chosenParts.map((p) => p.text).join("\n").trim();
}

async function callGemini({ apiKey, model, prompt, jsonMode = true }) {
  const chosenModel = (model || DEFAULT_MODEL).trim();
  try {
    const text = await callGeminiOnce({ apiKey, model: chosenModel, prompt, jsonMode });
    return { text, modelUsed: chosenModel };
  } catch (err) {
    // Handle transient 429 rate-limit / 503 overload by retrying once after short delay,
    // or trying an alternate Flash model from the key's available list.
    if (err.status === 429 || err.status === 503) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const text = await callGeminiOnce({ apiKey, model: chosenModel, prompt, jsonMode });
        return { text, modelUsed: chosenModel };
      } catch {
        // Fall through to try another Flash model
      }
    }

    // If model is not found / unsupported / rate-limited, try other working Flash models for this key
    if (
      err.status === 404 ||
      err.status === 429 ||
      err.status === 503 ||
      /not found|not supported|quota|rate/i.test(err.message || "")
    ) {
      const candidates = await listAvailableFlashModels(apiKey);
      for (const altModel of candidates) {
        if (altModel === chosenModel) continue;
        try {
          const text = await callGeminiOnce({
            apiKey,
            model: altModel,
            prompt,
            jsonMode
          });
          if (err.status === 404 || /not found|not supported/i.test(err.message || "")) {
            chrome.storage.local.set({ geminiModel: altModel });
          }
          return { text, modelUsed: altModel };
        } catch {
          // Try next candidate
        }
      }
    }
    throw err;
  }
}

async function solveQuizQuestion(payload) {
  const { apiKey, model, question, options, multiSelect } = payload || {};
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Missing Gemini API key.");
  }
  if (!Array.isArray(options) || options.length === 0) {
    throw new Error("No quiz options found.");
  }

  const formattedOptions = options.map((opt, idx) => `${idx}: ${opt}`).join("\n");

  const instruction = multiSelect
    ? "This is a multiple-select question (one or more options may be correct). Return all correct 0-based indices."
    : "This is a single-choice question. Return exactly one best 0-based index.";

  const prompt = [
    "You are answering a Udemy course quiz question accurately.",
    instruction,
    'Respond ONLY with valid JSON in this exact format: {"selectedIndices": [0]}',
    "",
    `Question: ${question || "(No question text provided)"}`,
    "",
    "Options:",
    formattedOptions
  ].join("\n");

  const { text: rawText, modelUsed } = await callGemini({
    apiKey,
    model,
    prompt,
    jsonMode: true
  });

  const candidates = extractJsonCandidates(rawText);
  let indices = [];

  for (const parsed of candidates) {
    if (parsed && Array.isArray(parsed.selectedIndices)) {
      indices = parsed.selectedIndices
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < options.length);
      if (indices.length > 0) break;
    } else if (parsed && Number.isInteger(Number(parsed.selectedIndex))) {
      const idx = Number(parsed.selectedIndex);
      if (idx >= 0 && idx < options.length) {
        indices = [idx];
        break;
      }
    }
  }

  // Fallback: extract bare integer index if JSON didn't match expected keys
  if (indices.length === 0 && rawText) {
    const numMatch = rawText.match(/\b(\d+)\b/);
    if (numMatch) {
      const idx = Number(numMatch[1]);
      if (Number.isInteger(idx) && idx >= 0 && idx < options.length) {
        indices = [idx];
      }
    }
  }

  indices = Array.from(new Set(indices));
  if (!multiSelect && indices.length > 1) {
    indices = [indices[0]];
  }

  if (indices.length === 0) {
    throw new Error(`Unparseable Gemini response: ${rawText.slice(0, 80)}`);
  }

  return { selectedIndices: indices, modelUsed };
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;

    if (msg.type === "SOLVE_QUIZ") {
      solveQuizQuestion(msg.payload)
        .then((result) => sendResponse({ ok: true, ...result }))
        .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
      return true;
    }

    if (msg.type === "TEST_GEMINI_KEY") {
      callGemini({
        apiKey: msg.apiKey,
        model: msg.model,
        prompt: 'Reply with {"ok": true}',
        jsonMode: true
      })
        .then((res) => sendResponse({ ok: true, modelUsed: res.modelUsed }))
        .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
      return true;
    }

    return false;
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DEFAULT_MODEL,
    extractJsonCandidates,
    solveQuizQuestion
  };
}
