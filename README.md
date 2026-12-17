# BolForm AI — Intelligent Multilingual AI-Powered Voice-Based Form Automation Platform

**Author:** Muhammad Zain ([https://github.com/mzain111](https://github.com/mzain111))  
**Repository:** [https://github.com/mzain111/bolform-ai](https://github.com/mzain111/bolform-ai)  
**Production URL:** [https://bolform-ai.vercel.app](https://bolform-ai.vercel.app)

> **Overview:** Speak naturally in English, Urdu (`اردو`), Roman Urdu, or mixed code-switched speech to auto-fill pre-built Pakistani form templates, scanned paper forms, or custom forms using Google Gemini multimodal AI — complete with evidence-based confidence scoring, smart error detection, a conversational step-by-step assistant, analytics, privacy governance, and an accessible Urdu-first dark/light UI.

---

## Core Capabilities

1. **Multilingual Voice & Text Auto-Fill (`/fill`):**
   - Dual voice capture using browser `MediaRecorder` (sending audio `inlineData` to Gemini via `POST /api/autofill`) and live Web Speech `SpeechRecognition` (`ur-PK` / `en-US`) plus editable text transcript fallback.
   - Automatic language detection across **English**, **Urdu**, **Roman Urdu**, and **Mixed Urdu + English** code-switched speech, surfacing a live detected-language status pill.
   - Preserves existing filled answers while applying targeted voice corrections (e.g., `"Naam ghalat hai, Zain likho"`).
2. **Evidence-Based AI Confidence Scoring & Verification Badges:**
   - Calibrates Gemini's per-field acoustic/OCR evidence with deterministic Pakistani format checks (`XXXXX-XXXXXXX-X` CNIC, `03XX-XXXXXXX` mobile, email syntax, dropdown options, Yes/No checkboxes).
   - Renders color-coded badges per field: **High (`85%–100%` Verified)**, **Medium (`60%–84%` Check)**, and **Low / Uncertain (`< 60%` Uncertain)** with one-click **Confirm** and automatic `100% Manual Verified` state on edit.
3. **Smart Cross-Field Error & Consistency Detection:**
   - Non-blocking validation banner flagging invalid Pakistani mobile numbers, email syntax/domain typos (e.g., `.con`, `gmial.com`), incomplete CNICs, unrealistic ages, duplicate applicant/guardian names or repeated phone numbers, and missing mandatory fields—with one-click **Apply Suggested Fix** and **Jump to field** controls.
4. **Conversational AI Form Assistant:**
   - Live completion progress bar (`Completed: X / Y required fields`) and average AI confidence readout.
   - Automatically identifies the next missing required or low-confidence field, prompts in the user's preferred/detected language, accepts direct **Voice Reply** or **Text Reply + Send**, reads questions aloud via Web Speech `speechSynthesis`, and provides a **Review & Confirm Answers** modal before final submission.
5. **Advanced Document & CNIC OCR Pipeline:**
   - Client-side `<canvas>` **blur (Laplacian variance) and brightness quality gate** before uploading CNICs or blank form scans, with **Retake Photo** / **Proceed Anyway** options and browser JPEG compression (`compressPhoto`).
   - Enhanced `/api/ai/extract-form` extraction supporting **checkboxes** (`Yes` / `No`) and **grouped/tabular sections**.
   - Interactive **Side-by-Side Document Preview** panel with **Zoom In / Out / Reset** and **Rotate 90°** controls.
6. **Analytics Dashboard (`/analytics`):**
   - Tracks total completed forms, scanned OCR documents processed, completion rate, average completion time (`completionTimeSeconds`), and AI extraction confidence, plus SVG/Tailwind breakdowns for form sources, detected speech languages, and recent submissions.
7. **Form History Management (`/history`) & Printable Slips (`/forms/[id]/print`):**
   - 3-card KPI strip, title search, source filter tabs (`All`, `Templates`, `Scanned`, `Custom`), inline field editing, **A4 PDF export** (`jsPDF`), **JSON export**, **WhatsApp share**, and clean `@media print` printable slips.
8. **Accessible Urdu-First (`EN / اردو`) & Persistent Dark/Light Mode:**
   - Navbar toggles persisted in `localStorage` (`bolform_ui_lang` and `bolform_theme`) with `dir="rtl"` Urdu-first field labels, comfortable `.urdu-text` line-height, automatic Urdu speech synthesis selection, and full Tailwind v4 dark mode across workspaces.
9. **Privacy & Data Governance (`/api/privacy`):**
   - Sensitive-field masking (`CNIC`, `phone`, `email`) via `maskSensitiveValue` in History cards and the pre-submission Review modal.
   - Transient image processing (uploaded CNIC and paper form photos stay in client memory for OCR and are never persisted to MongoDB or server disk).
   - Authenticated, user-scoped deletion controls for **Delete All Form History** and **Delete Account & All Data**.

---

## Tech Stack

- **Framework:** Next.js `16.5.1` (App Router, Turbopack, `proxy.js` route protection)
- **UI & Styling:** React `19.3.1`, Tailwind CSS v4 (`@tailwindcss/turbopack`), `lucide-react`
- **AI & Validation:** Google Gemini REST API (`v1beta`, `x-goog-api-key` header, multi-key/model rotation across `gemini-3.5-flash-lite` and `gemini-2.5-flash`), `zod`
- **Database & Auth:** MongoDB + `mongoose`, `bcryptjs` password hashing, `jose` HS256 JWT `httpOnly` session cookies (`bolform_session`)
- **PDF & Exports:** `jspdf` client-side PDF generation + `@media print` sheets

---

## Project Structure

```text
bolform-ai/
├── app/
│   ├── (auth)/login & register      # Sign-in and account registration
│   ├── analytics/page.jsx           # Protected Analytics & Privacy dashboard
│   ├── api/
│   │   ├── ai/extract-form/route.js # Blank form OCR (fields, checkboxes, sections)
│   │   ├── autofill/route.js        # Voice/text/CNIC autofill + confidence + validation
│   │   ├── auth/                    # login, logout, register
│   │   ├── forms/                   # GET, POST, GET/PATCH/DELETE [id]
│   │   ├── privacy/route.js         # DELETE history or account + all data
│   │   └── submissions/route.js     # Re-exports /api/forms handlers
│   ├── fill/page.jsx                # Protected Smart Voice Form workspace
│   ├── forms/[id]/print/page.jsx    # Printable A4 form sheet
│   ├── history/page.jsx             # Saved Forms history, edit & export
│   ├── globals.css                  # Tailwind v4 dark variant, .urdu-text, print rules
│   ├── layout.js                    # Root layout + PreferencesProvider
│   └── page.jsx                     # Public landing page + interactive demo
├── components/                      # FillWorkspace, HistoryWorkspace, AnalyticsWorkspace,
│                                    # Navbar, AppShell, PreferencesProvider, VoiceFeedbackSpeaker, etc.
├── config/formTemplates.ts          # 5 bilingual Pakistani form templates
├── lib/
│   ├── auth.js                      # JWT signing/verification & httpOnly cookies
│   ├── db.js                        # Cached serverless Mongoose connection
│   ├── exportUtils.js               # jsPDF slip builder & WhatsApp share URL
│   ├── formatters.js                # Pakistani formatting, smart validation & masking
│   ├── gemini.js                    # Multimodal Gemini OCR/voice engine & key rotation
│   └── validators.js                # Zod schemas & deterministic confidence calibration
├── models/
│   ├── FormSubmission.js            # Submission schema (fields, values, aiMetadata, duration)
│   └── User.js                      # User account schema
└── proxy.js                         # Route guard for /fill, /history, /forms, /analytics
```

---

## Setup & Environment Variables

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables in `.env.local` (see `.env.example`):**

   | Variable | Required | Purpose |
   | :--- | :---: | :--- |
   | `MONGODB_URI` | Yes | MongoDB Atlas connection string |
   | `JWT_SECRET` | Yes | Secret string (32+ chars) for signing `httpOnly` session cookies |
   | `GEMINI_API_KEY` | Yes | Google Gemini API key (supports comma-separated keys for rotation) |

   Optional overrides supported by `lib/gemini.js`: `GEMINI_API_KEYS`, `GEMINI_MODEL`, `AI_MODEL`.

3. **Run locally & verify:**
   ```bash
   npm run dev                         # http://localhost:3000
   npm run lint                        # ESLint check
   npx tsc --noEmit -p jsconfig.json   # TypeScript / jsconfig verification
   npm run build                       # Production Next.js build
   ```

---

## Evaluation & Demo Guide

1. **Register or Sign In:** Open `/register` (or `/login`) to create an account and receive an authenticated `bolform_session` cookie.
2. **Try Templates, Voice & CNIC OCR (`/fill`):**
   - Pick any of the 5 Pakistani form templates (e.g., *Hospital / OPD Slip*, *University Admission Form*, *Govt / WASA / Police Complaint*) or upload a photo of a blank paper form under **Scan Blank Form**.
   - Click **Record Voice** or type mixed Urdu/English text (e.g., `"Mera naam Zain Ali hai, CNIC 3520212345671, phone 03001234567"`), inspect the detected language pill, per-field confidence badges, and any one-click fixes in the **Smart Error & Consistency Check** banner.
   - Use the **Conversational AI Form Assistant** to answer remaining missing/uncertain fields step-by-step, inspect uploaded scans in the zoomable/rotatable **Side-by-Side Document Preview**, and submit via **Review & Confirm Answers**.
3. **Test Accessibility & Theme Toggles:** Use the **EN / اردو** and **Light / Dark** toggles in the top navbar to switch between English and Urdu-first RTL layout or dark/light themes across all screens.
4. **Inspect History, Exports & Analytics:**
   - Open `/history` to toggle **Mask Sensitive Data**, edit saved entries, export **PDF** or **JSON**, share via **WhatsApp**, or open `/forms/[id]/print`.
   - Open `/analytics` to inspect KPI cards, source/language charts, submission durations, AI extraction confidence, and **Privacy & Data Governance** controls.
