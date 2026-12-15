# Project Proposal & Technical Overview — BolForm AI

**Project Title:** BolForm AI — Voice-Powered Smart Form Filler  
**Author:** Zain ([https://github.com/mzain111](https://github.com/mzain111))  
**Repository:** [https://github.com/mzain111/bolform-ai](https://github.com/mzain111/bolform-ai)  

---

## 1. Problem Statement
Digital and paper forms remain a major barrier for everyday users—especially patients at hospital reception desks, students applying for university admissions, and citizens completing KYC or job applications. Typing dozens of structured inputs on mobile keyboards is slow and error-prone, and most software fails when users naturally mix **Urdu, Roman Urdu, and English** in a single sentence (e.g., *"Mera naam Zain hai, age 24, phone 0300-1234567"*). Additionally, blank paper forms often lack digital counterparts.

## 2. Proposed Solution
**BolForm AI** combines multimodal **Gemini Vision** and **Gemini Audio/Text** inside a Next.js App Router full-stack web app:
- **Any Form Source:** Users choose from 4 pre-built bilingual templates, snap a photo of any blank paper form to auto-generate digital fields, or compose custom fields.
- **Natural Multilingual Voice Input:** Users can record raw voice audio (`MediaRecorder`) directly for Gemini or use live `SpeechRecognition` dictation (`en-US` / `ur-PK`), without learning rigid voice commands.
- **State-Preserving Auto-Fill:** Already-filled fields are preserved across multiple voice turns unless explicitly corrected; remaining missing required fields are highlighted and spoken aloud via `window.speechSynthesis`.
- **Persistent Archive & PDF Export:** Completed submissions are stored privately per user in MongoDB Atlas (`FormSubmission`), editable in `/history`, exportable as JSON, and printable via a clean `@media print` sheet (`/forms/[id]/print`).

---

## 3. Gemini Multimodal Pipeline & Resilience Architecture

1. **Multi-Key Rotation (`lib/gemini.js`):** Supports comma-separated keys in `GEMINI_API_KEY` and rotates across `(apiKey, model)` pairs automatically whenever HTTP `429` or `503` occurs.
2. **Dynamic Model Discovery & Filtering:** Queries `GET /v1beta/models` and strictly excludes zero-quota or specialized endpoints (`omni`, `exp`, `experimental`, `live`, `tts`, `imagen`, `veo`, `embedding`, `robotics`, `computer-use`, `deep-research`, `2.0`, `1.5`, `1.0`), prioritizing `gemini-3.8-flash` → `gemini-3*-flash*` → `gemini-2.5-flash`.
3. **Image-to-Form Digitizer (`extractFormFieldsFromImage`):** Accepts canvas-compressed paper form photos, enforces a non-form gatekeeper (`isForm`), and returns null-safe Zod-validated fields with English & Urdu labels.
4. **Voice-to-Form Mapper (`fillFormFromVoice`):** Accepts either recorded audio (`inlineData`) or a text transcript alongside `fields` and `currentValues`, preserving existing answers and generating bilingual (`feedbackEnglish` / `feedbackUrdu`) guidance listing remaining required fields.
5. **Serverless Timeout Guard:** Both `/api/ai/extract-form` and `/api/ai/fill-form` export `maxDuration = 60`.

---

## 4. Database Schema Overview

- **`User` (`models/User.js`):** `name`, unique lowercase `email`, `passwordHash` (`bcryptjs` cost 10), `preferredLanguage` (`"en"` | `"ur"`), `createdAt`.
- **`FormSubmission` (`models/FormSubmission.js`):** `userId` (indexed ref `User`), `title`, `titleUrdu`, `templateId`, `sourceType` (`"template"` | `"scanned"` | `"custom"`), `fields` (`[{ id, label, labelUrdu, type, required, options }]`), `values` (key-value map), `status` (`"completed"` | `"draft"`), `createdAt`, `updatedAt`.

---

## 5. Viva Talking Points

1. **Why Dual Voice Input (`MediaRecorder` + `SpeechRecognition`)?**  
   Browser `SpeechRecognition` offers instant live dictation in Chrome, while `MediaRecorder` + Gemini multimodal audio natively understands mixed Urdu, English, and Roman Urdu code-switching in one recording—even on devices where Web Speech recognition struggles with Urdu accents.
2. **How do you prevent AI from wiping out previously filled fields?**  
   `fillFormFromVoice` passes `currentValues` in the prompt AND executes a deterministic server-side merge (`incoming || existing`) across known field IDs, guaranteeing prior values stay intact unless updated.
3. **How do you handle paper forms that have never been digitized before?**  
   `extractFormFieldsFromImage` compresses the photo client-side via HTML5 Canvas (`1024px`, JPEG `0.8`) and uses Gemini Vision + null-safe Zod validation to dynamically render interactive React inputs matching detected field types (`text`, `date`, `select`, `tel`, `textarea`).
4. **How is user privacy and security enforced?**  
   Every route under `/fill`, `/history`, `/forms`, `/api/ai/*`, and `/api/forms/*` checks the signed `httpOnly` HS256 JWT cookie (`jose`) via `proxy.js` and `getServerSession()`, and all MongoDB queries filter strictly by `session.userId`.
5. **How does the app survive Gemini API quota or demand spikes?**  
   `lib/gemini.js` combines multi-key rotation, dynamic active-model discovery (excluding zero-quota experimental/specialized models), and structured fallback error messages so transient `429`/`503` spikes recover smoothly.
