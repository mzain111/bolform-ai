# BolForm AI — Voice-Powered Smart Form Filler

**Author:** Zain ([https://github.com/mzain111](https://github.com/mzain111))  
**Repository:** [https://github.com/mzain111/bolform-ai](https://github.com/mzain111/bolform-ai)  

> **One-Line Pitch:** Speak once in English, Urdu (`اردو`), or Roman Urdu to auto-fill pre-built templates, scanned paper forms, or custom forms using Google Gemini multimodal AI — with missing-field voice prompts, bilingual read-aloud, and printable PDF export.

---

## Problem Statement

Long digital and paper forms (hospital patient intake, university admissions, job applications, banking KYC) create major friction for:
1. **Multilingual & Non-Technical Users:** Millions of citizens are comfortable speaking in Urdu or mixed Urdu-English (Roman Urdu) rather than typing formal English into dozens of small inputs.
2. **Paper-First Workflows:** Clinics, offices, and campuses still hand out physical printed sheets that require manual digitization.
3. **Incomplete Submissions:** Users frequently miss required fields and struggle to review what they entered before submitting.

**BolForm AI** eliminates manual form typing by pairing multimodal Gemini Vision (blank form digitization) and Gemini Audio/Language understanding (bilingual voice auto-fill) with persistent MongoDB storage.

---

## Key Features

- **3 Form Sources (`/fill`):**
  1. **Pre-Built Templates:** Hospital Patient Intake Form, Job Application Form, University Admission Form, and Customer KYC Form.
  2. **Scan Blank Paper Form (`POST /api/ai/extract-form`):** Upload or snap a photo of any blank paper form; Gemini Vision detects the form title and generates interactive fields (`text`, `number`, `date`, `email`, `tel`, `textarea`, `select`) with English & Urdu labels.
  3. **Custom Form Builder:** Add or remove custom fields on the fly with English/Urdu labels, types, options, and required flags.
- **Dual Voice Input Bar:**
  - **Record Voice (Gemini Audio):** Uses browser `MediaRecorder` to capture natural Urdu + English mixed audio and send it as `inlineData` to Gemini (`POST /api/ai/fill-form`).
  - **Live Dictation + Text Fallback:** Uses `window.SpeechRecognition` / `webkitSpeechRecognition` with `en-US` / `ur-PK` language toggle, plus an editable transcript fallback box.
- **Smart Auto-Fill & Missing-Field Assistant:**
  - Maps speech to matching fields while **preserving already-filled answers** unless explicitly corrected.
  - Highlights unfilled required fields and lets the user tap the mic again to fill only what is missing.
  - Built-in Web Speech API (`window.speechSynthesis`) read-aloud button (`Read Aloud (EN)` / `اردو میں سنیں`) reads missing-field prompts or filled summaries aloud.
- **Saved Forms History (`/history`) & Printable Sheet (`/forms/[id]/print`):**
  - Save completed forms or drafts to MongoDB (`FormSubmission`), search/filter, edit values inline, export as JSON, or print/save as PDF with a clean `@media print` layout.
- **Resilient Gemini Engine (`lib/gemini.js`):**
  - Multi-key rotation (comma-separated `GEMINI_API_KEY`) on HTTP `429` / `503`.
  - Dynamic model discovery via `GET /v1beta/models`, prioritizing `gemini-3.8-flash`, `gemini-3*-flash*`, and `gemini-2.5-flash` while strictly excluding zero-quota/specialized models (`omni`, `exp`, `experimental`, `live`, `tts`, `imagen`, `veo`, `embedding`, `robotics`, `computer-use`, `deep-research`, `2.0`, `1.5`, `1.0`).

---

## System Architecture

```text
Browser Client (Next.js App Router)
  ├── /             Landing Page + Interactive Bilingual Demo Preview
  ├── /login        JWT Auth Sign-In (/register for Sign-Up)
  ├── /fill         3 Form Sources + MediaRecorder / SpeechRecognition + SpeechSynthesis
  ├── /history      Saved Forms Search, Filter, Edit, JSON Export & Delete
  └── /forms/[id]/print   Clean @media print PDF Sheet
         │
         ▼  HTTPS + httpOnly JWT Cookie (`bolform_session` via jose)
Next.js Route Handlers (maxDuration = 60 on AI routes)
  ├── /api/auth/*              Register, Login, Logout (Zod + bcryptjs cost 10 + jose)
  ├── /api/ai/extract-form     Canvas-compressed image ──► Gemini Vision ──► Form Schema
  ├── /api/ai/fill-form        Audio / Transcript + currentValues ──► Gemini ──► Merged Values
  └── /api/forms & /api/forms/[id]   User-scoped MongoDB CRUD (`FormSubmission`)
         │
         ▼
MongoDB Atlas (Mongoose cached serverless connection in `lib/db.js`)
  ├── users            (name, unique email, passwordHash, preferredLanguage, createdAt)
  └── formsubmissions  (userId, title, titleUrdu, templateId, sourceType, fields, values, status)
```

---

## Folder Structure

```text
bolform-ai/
├── app/
│   ├── (auth)/login & register    # Authentication UI
│   ├── api/
│   │   ├── ai/extract-form        # Blank paper form OCR -> JSON schema
│   │   ├── ai/fill-form           # Voice audio/transcript -> merged field values
│   │   ├── auth/                  # register, login, logout handlers
│   │   └── forms/                 # GET, POST, GET [id], PATCH [id], DELETE [id]
│   ├── fill/page.jsx              # Smart Voice Form Workspace
│   ├── forms/[id]/print/page.jsx  # Clean Printable / PDF View
│   ├── history/page.jsx           # Saved Forms History & JSON Export
│   └── page.jsx                   # Landing Page with Interactive Preview
├── components/                    # FillWorkspace, HistoryWorkspace, VoiceFeedbackSpeaker, etc.
├── docs/proposal.md               # Semester Proposal, Architecture & Viva Talking Points
├── lib/
│   ├── auth.js                    # jose HS256 JWT & httpOnly cookie helpers
│   ├── db.js                      # Cached Mongoose connection for serverless
│   ├── gemini.js                  # Resilient multi-key Gemini Vision + Audio pipeline
│   ├── templates.js               # 4 pre-built bilingual form templates
│   └── validators.js              # Strict Zod schemas
├── models/
│   ├── FormSubmission.js          # Saved user form submissions schema
│   └── User.js                    # User account schema
├── proxy.js                       # Route protection redirecting to /login
├── .env.example                   # Environment template
└── package.json
```

---

## Local Setup & Environment Variables

1. Clone & install dependencies:
   ```bash
   git clone https://github.com/mzain111/bolform-ai.git
   cd bolform-ai
   npm install
   ```
2. Create `.env.local` from `.env.example`:

   | Variable | Required | Description |
   | :--- | :---: | :--- |
   | `MONGODB_URI` | Yes | MongoDB Atlas connection string |
   | `GEMINI_API_KEY` | Yes | Google AI Studio key (comma-separated for multi-key rotation) |
   | `JWT_SECRET` | Yes | Secret string (32+ chars) for signing `httpOnly` session cookies |

3. Run locally or build:
   ```bash
   npm run dev     # http://localhost:3000
   npm run lint    # ESLint verification
   npm run build   # Production Next.js build
   ```
