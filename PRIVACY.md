# Privacy Policy — Jarvis for Udemy

**Last updated:** December 9, 2026

Jarvis for Udemy is designed with a local-first architecture. The extension does not operate any backend servers, analytics, tracking, or telemetry.

## 1. Data Stored Locally
All settings, session counters, and your optional Google Gemini API key are stored exclusively on your own device using the browser's `chrome.storage.local` API. This data never leaves your browser except as described below.

## 2. Third-Party API Requests (Optional AI Quiz Mode)
- When you choose **Quiz Mode: AI Solver (Gemini)** and enter your own Gemini API key, Jarvis for Udemy sends **only the current quiz question text and answer options** directly from your browser background service worker to Google's Gemini API (`https://generativelanguage.googleapis.com`).
- Requests are governed by Google's Gemini API Terms of Service and Privacy Policy.
- If you select **Trial & Error (No API)** or **Skip Quizzes**, zero external network requests are made.

## 3. Permissions Used
- **`storage`**: Saves your preferences, counters, and optional API key locally.
- **`activeTab` / `scripting`**: Detects whether the active tab is a Udemy course page and injects the companion script when you start automation on an already-open tab.
- **Host access (`https://generativelanguage.googleapis.com/*`)**: Used strictly to call Google's Gemini API when AI Quiz Solver is enabled with your key.
- **Content scripts (`https://*.udemy.com/course/*/learn/*`)**: Runs only inside Udemy course player pages (including Udemy Business company subdomains).

## 4. Data Collection & Sharing
The developer does not collect, view, store, sell, or share any personal information, Udemy credentials, browsing history, or course data.

## 5. Contact
For questions or data-related inquiries, open an issue in the project repository.
