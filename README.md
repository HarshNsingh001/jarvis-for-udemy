# Jarvis for Udemy

[![Microsoft Edge Add-ons](https://img.shields.io/badge/Microsoft%20Edge%20Add--ons-Install%20Extension-0078D7?style=for-the-badge&logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/jarvis-for-udemy/jlikaalfppdjokajkbkmofjiigdffbll)
[![GitHub Release](https://img.shields.io/github/v/release/HarshNsingh001/jarvis-for-udemy?style=for-the-badge&color=7c3aed)](https://github.com/HarshNsingh001/jarvis-for-udemy/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)

<p align="center">
  <img src="icons/icon300.png" alt="Jarvis for Udemy Logo" width="110" />
</p>

A clean, Manifest V3 browser extension for **Udemy** and **Udemy Business** that helps learners move smoothly through courses: it fast-forwards videos to the completion window, scrolls and verifies reading articles, solves quizzes and practice exams using your own Gemini API key (or local trial-and-error), and skips already-completed sections or manual labs when configured.

> **Disclaimer:** Jarvis for Udemy is an independent personal study companion and is not affiliated with or endorsed by Udemy.

---

## Screenshots

| Popup & Live Progress Stats | Video Auto-Advance (`Seeked to 8:31 / 8:34`) |
| :---: | :---: |
| ![Jarvis Popup](screenshots/Screenshot%202026-12-09%20183048.png) | ![Video Auto-Advance](screenshots/Screenshot%202026-12-09%20182953.png) |
| **Exam Mode (`Asking Gemini for quiz answer...`)** | **Practice Test Passed (`100% — 21/21`)** |
| ![Exam Mode Gemini Solver](screenshots/Screenshot%202026-12-09%20183421.png) | ![Exam Passed 100%](screenshots/Screenshot%202026-12-09%20183834.png) |

---

## Feature & Content-Type Matrix

| Course Item Type | Detection Method | Default Action | Configurable Options | Completion Verified |
| :--- | :--- | :--- | :--- | :--- |
| **Video Lectures** | `<video>` metadata + player state | Seek to `duration - buffer` (default `15s`) and let Autoplay advance | Buffer (`3s–120s`), Skip completed | Yes (last seconds + Autoplay) |
| **Articles / Reading** | `/learn/lecture/` with no `<video>` | Scroll top → middle → bottom, wait for auto-tick, or click **Mark as complete** / checkbox | Toggle `Auto-complete Articles` | Yes (sidebar tick checked before advancing) |
| **Standard Quizzes** | `/learn/quiz/` or `mc-quiz` form | Solve via Gemini AI (`Check answer` → `Next` → `See results`) | `AI Solver`, `Trial & Error`, `Skip Quizzes` | Yes (results + jump/continue) |
| **Practice Tests / Exam Mode** | `/learn/quiz/*/test` or `/learn/practice` | Answer sequentially with Gemini AI; blocks `Finish test` until final question (`N/N`) | `AI Solver`, `Trial & Error`, `Skip Quizzes` | Yes (final-question guard + modal confirm) |
| **Labs / Coding Exercises / Role Play** | `/learn/lab`, `/coding-exercise`, `/role-play` | Skip to next item via sidebar | Toggle `Skip Labs & Coding Exercises` | Skipped for manual completion |
| **Already-Completed Items** | Sidebar checkbox + `X / Y` section progress | Play/solve unless skip toggle is enabled | Toggle `Skip already-completed items` | Jumps directly over completed items & sections |

---

## Quiz Mode Comparison Matrix

| Capability | AI Solver (Gemini) | Trial & Error (No API) | Skip Quizzes |
| :--- | :---: | :---: | :---: |
| API Key Required | Yes (User's own Gemini key) | No | No |
| Standard Quizzes (`/learn/quiz/`) | High accuracy | Retries until Check Answer passes | Skips via sidebar |
| Practice Tests / Exam Mode | Answers every question accurately | Picks option #1 | Skips via sidebar |
| Rate-Limit & Model Fallback | Auto-retries `429/503` + `ListModels` discovery | N/A (100% local) | N/A |
| Privacy | Sends only current question + options to Google Gemini | Zero external requests | Zero external requests |

---

## Browser & Platform Compatibility Matrix

| Environment | URL Pattern | Support Status | Notes |
| :--- | :--- | :---: | :--- |
| **Microsoft Edge** | `www.udemy.com/course/*/learn/*` | Supported | Built for MV3, supports split-screen & desktop layouts |
| **Google Chrome / Brave** | `www.udemy.com/course/*/learn/*` | Supported | Same Manifest V3 package |
| **Udemy Business (Enterprise)** | `*.udemy.com/course/*/learn/*` | Supported | Works inside authenticated corporate SSO sessions |
| **Non-English Udemy UIs** | Any `*.udemy.com/course/*/learn/*` | Supported | Uses `data-purpose` & ARIA fallbacks alongside text |

---

## Permissions & Privacy Matrix

| Permission / Host | Purpose | Data Leaves Browser? |
| :--- | :--- | :--- |
| `storage` | Persist user settings, session counters, and local Gemini key | No (`chrome.storage.local`) |
| `activeTab` & `scripting` | Check if current tab is Udemy and attach scripts to already-open tabs on Start | No |
| `https://generativelanguage.googleapis.com/*` | Send current quiz question + options to Gemini when AI mode is active | Only to Google Gemini API using user's key |
| `https://*.udemy.com/course/*/learn/*` | Run companion UI & automation only on Udemy course player pages | No |

Read the full [Privacy Policy](PRIVACY.md).

---

## Project Structure

```text
jarvis-for-udemy/
├── manifest.json          # Manifest V3 configuration
├── background.js          # Service worker for Gemini API calls, retries & model discovery
├── popup.html / .css / .js # Toolbar popup UI, stats, onboarding & settings
├── src/
│   ├── constants.js       # Shared state, defaults, URL & progress parsers
│   ├── dom.js             # Shadow DOM / iframe helpers & quiz-scoped selectors
│   ├── navigation.js      # Sidebar traversal, section expansion & completed-item skip
│   ├── video.js           # Video metadata trigger, end-buffer seek & snapback retry
│   ├── article.js         # Reading scroll, auto-tick wait & Mark as complete handler
│   ├── quiz.js            # Standard quiz, Practice Test & Exam Mode solver
│   ├── hud.js             # Shadow DOM floating control widget on Udemy pages
│   └── main.js            # Main loop, storage sync & context lifecycle guard
├── icons/                 # Extension icons (16, 48, 128, 300px)
├── tests/run-tests.js     # Automated manifest, syntax & parser unit tests
├── scripts/build-zip.ps1  # Release zip packager (outputs to dist/)
└── PRIVACY.md             # Store-ready privacy policy
```

---

## Installation

### Option 1: One-Click Install (Recommended)
Install directly from the official **[Microsoft Edge Add-ons Store](https://microsoftedge.microsoft.com/addons/detail/jarvis-for-udemy/jlikaalfppdjokajkbkmofjiigdffbll)** (works on Microsoft Edge).

### Option 2: Manual / Developer Mode (Edge, Chrome, Brave)
1. Download the latest release zip from [GitHub Releases](https://github.com/HarshNsingh001/jarvis-for-udemy/releases/latest) (or clone this repo):
   ```bash
   git clone https://github.com/HarshNsingh001/jarvis-for-udemy.git
   ```
2. Open `edge://extensions/` (or `chrome://extensions/`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.
5. Open any Udemy course lecture, click the **Jarvis for Udemy** icon in your toolbar, and press **Start Automation**.

### Setting Up Gemini AI Mode (Optional)
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Open the extension popup, ensure **Quiz Mode** is set to **AI Solver (Gemini)**, paste your key, and click **Test**.
3. If you prefer zero API setup, switch **Quiz Mode** to **Trial & Error (No API)**.

---

## Development, Testing & Packaging

- **Run unit & syntax checks:**
  ```bash
  node tests/run-tests.js
  ```
- **Build release `.zip` for Edge Add-ons / Chrome Web Store:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/build-zip.ps1
  ```

---

## License

MIT License — see [LICENSE](LICENSE) for details.
