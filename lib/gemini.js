import { z } from "zod";
import {
  applyPakistaniFieldFormatting,
  detectFormValidationIssues,
} from "./formatters.js";
import { calibrateFieldConfidence } from "./validators.js";

export class GeminiAIError extends Error {
  constructor(message, status = 502, code = "GEMINI_AI_ERROR") {
    super(message);
    this.name = "GeminiAIError";
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const ALLOWED_GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
const MODEL_TIMEOUT_MS = {
  "gemini-3.5-flash-lite": 20000,
  "gemini-2.5-flash": 35000,
};
const RETRYABLE_STATUSES = new Set([404, 429, 503, 504]);
const MAX_FALLBACK_ATTEMPTS = 4;

function getModelTimeoutMs(model) {
  return MODEL_TIMEOUT_MS[String(model || "").toLowerCase()] ?? 20000;
}

const ALLOWED_FIELD_TYPES = [
  "text",
  "number",
  "date",
  "email",
  "tel",
  "textarea",
  "select",
  "checkbox",
];

const nullSafeString = (fallback = "") =>
  z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      const cleaned = typeof val === "string" ? val.trim() : "";
      return cleaned || fallback;
    });

const nullSafeBoolean = (fallback = false) =>
  z
    .union([z.boolean(), z.string()])
    .nullable()
    .optional()
    .transform((val) => {
      if (typeof val === "boolean") return val;
      if (typeof val === "string") {
        return val.trim().toLowerCase() === "true";
      }
      return fallback;
    });

const nullSafeStringArray = () =>
  z
    .array(z.string().nullable().optional())
    .nullable()
    .optional()
    .transform((arr) => {
      if (!Array.isArray(arr)) return [];
      return arr
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean);
    });

const nullSafeFieldType = () =>
  z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      const normalized = typeof val === "string" ? val.trim().toLowerCase() : "";
      return ALLOWED_FIELD_TYPES.includes(normalized) ? normalized : "text";
    });

const nullSafeConfidence = () =>
  z
    .union([z.number(), z.string()])
    .nullable()
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return 85;
      const num = Number(val);
      if (Number.isNaN(num)) return 85;
      return Math.max(0, Math.min(100, Math.round(num)));
    });

const extractedFieldSchema = z.object({
  id: nullSafeString("field"),
  label: nullSafeString("Untitled Field"),
  labelUrdu: nullSafeString(""),
  section: nullSafeString(""),
  type: nullSafeFieldType(),
  required: nullSafeBoolean(false),
  options: nullSafeStringArray(),
});

const extractRejectedSchema = z.object({
  isForm: z.literal(false),
  rejectionReason: nullSafeString(
    "This image does not appear to be a blank form or document."
  ),
});

const extractAcceptedSchema = z.object({
  isForm: z.literal(true).optional().default(true),
  title: nullSafeString("Scanned Paper Form"),
  titleUrdu: nullSafeString("اسکین شدہ فارم"),
  fields: z
    .array(extractedFieldSchema)
    .nullable()
    .optional()
    .transform((arr) => (Array.isArray(arr) ? arr : [])),
});

const fillResponseSchema = z.object({
  values: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()]).nullable().optional()
    )
    .nullable()
    .optional()
    .transform((obj) => {
      const out = {};
      if (!obj || typeof obj !== "object") return out;
      for (const [k, v] of Object.entries(obj)) {
        if (v !== null && v !== undefined) {
          out[k] = String(v).trim();
        }
      }
      return out;
    }),
  confidence: nullSafeConfidence(),
  feedbackEnglish: nullSafeString("Form fields updated from your voice input."),
  feedbackUrdu: nullSafeString(
    "آپ کی آواز کی ہدایت کے مطابق فارم کے خانے پُر کر دیے گئے ہیں۔"
  ),
});

const nullSafeRawConfidence = () =>
  z
    .union([z.number(), z.string()])
    .nullable()
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return 0.8;
      const num = Number(val);
      if (Number.isNaN(num)) return 0.8;
      const normalized = num > 1 ? num / 100 : num;
      return Math.max(0, Math.min(1, normalized));
    });

const fieldEvidenceItemSchema = z.object({
  rawConfidence: nullSafeRawConfidence(),
  reason: nullSafeString(""),
  isUncertain: nullSafeBoolean(false),
});

const detectedLanguageSchema = z
  .object({
    primary: z
      .string()
      .nullable()
      .optional()
      .transform((val) => {
        const lower = String(val || "").trim().toLowerCase();
        if (lower === "ur" || lower === "urdu") return "ur";
        if (lower === "roman-ur" || lower === "roman_urdu" || lower === "roman urdu") {
          return "roman-ur";
        }
        if (lower === "mixed" || lower === "code-switched" || lower === "bilingual") {
          return "mixed";
        }
        if (lower === "en" || lower === "english") return "en";
        return null;
      }),
    label: nullSafeString(""),
    isCodeSwitched: nullSafeBoolean(false),
  })
  .nullable()
  .optional();

const autofillResponseSchema = z.object({
  updatedFields: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()]).nullable().optional()
    )
    .nullable()
    .optional()
    .transform((obj) => {
      const out = {};
      if (!obj || typeof obj !== "object") return out;
      for (const [k, v] of Object.entries(obj)) {
        if (v !== null && v !== undefined) {
          const str = String(v).trim();
          if (str) out[k] = str;
        }
      }
      return out;
    }),
  fieldEvidence: z
    .record(z.string(), fieldEvidenceItemSchema)
    .nullable()
    .optional()
    .transform((obj) => (obj && typeof obj === "object" ? obj : {})),
  detectedLanguage: detectedLanguageSchema,
  missingRequiredFields: nullSafeStringArray(),
  confirmationMessage: nullSafeString(
    "Aap ki batayi hui maloomat form mein darj kar di gayi hain. Kya yeh maloomat theek hain?"
  ),
});

function stripMarkdownFences(rawText) {
  const trimmed = String(rawText || "").trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

function stripDataUrlPrefix(base64Input) {
  const trimmed = String(base64Input || "").trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

function sanitizeFieldId(rawId, fallbackIndex) {
  const cleaned = String(rawId || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || `field_${fallbackIndex + 1}`;
}

export function resolveApiKeys() {
  const rawCombined = [
    process.env.GEMINI_API_KEY || "",
    process.env.GEMINI_API_KEYS || "",
  ]
    .filter(Boolean)
    .join(",");

  const keys = rawCombined
    .split(/[,\s]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  return [...new Set(keys)];
}

export function isEligibleGeminiModel(modelId) {
  const lower = String(modelId || "").trim().toLowerCase();
  return ALLOWED_GEMINI_MODELS.includes(lower);
}

export function getModelPriorityTier(modelId) {
  const lower = String(modelId || "").trim().toLowerCase();
  if (lower === "gemini-3.5-flash-lite") return 0;
  if (lower === "gemini-2.5-flash") return 1;
  return 99;
}

export async function discoverEligibleModels(apiKey, excludeModel = "") {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models",
      {
        signal: controller.signal,
        headers: {
          "x-goog-api-key": apiKey,
        },
      }
    );
    if (!response.ok) {
      return [];
    }

    const data = await response.json().catch(() => null);
    const models = Array.isArray(data?.models) ? data.models : [];

    const candidates = models
      .filter((entry) => {
        const methods = Array.isArray(entry?.supportedGenerationMethods)
          ? entry.supportedGenerationMethods
          : [];
        if (!methods.includes("generateContent")) return false;

        const id = String(entry?.name || "").replace(/^models\//i, "");
        if (!isEligibleGeminiModel(id)) return false;
        if (
          excludeModel &&
          id.toLowerCase() === String(excludeModel).toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .map((entry) => String(entry.name).replace(/^models\//i, ""));

    const unique = [...new Set(candidates)];
    unique.sort((a, b) => {
      const tierDiff = getModelPriorityTier(a) - getModelPriorityTier(b);
      if (tierDiff !== 0) return tierDiff;
      return b.localeCompare(a, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });

    return unique;
  } catch (err) {
    console.warn("Failed to list Gemini models during failover:", err);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildRotationQueue(apiKeys, models, firstSignature) {
  const queue = [];
  const seen = new Set();

  for (const model of models) {
    for (const apiKey of apiKeys) {
      const signature = `${apiKey}::${model}`;
      if (signature === firstSignature || seen.has(signature)) continue;
      seen.add(signature);
      queue.push({ apiKey, model });
    }
  }

  return queue;
}

async function callGeminiEndpoint({ model, apiKey, parts }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const timeoutMs = getModelTimeoutMs(model);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const isGemini25Flash =
    String(model || "").trim().toLowerCase() === "gemini-2.5-flash";
  const generationConfig = {
    responseMimeType: "application/json",
    temperature: 0.2,
    ...(isGemini25Flash ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
  };

  let apiResponse;
  try {
    apiResponse = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig,
      }),
    });
  } catch (networkError) {
    if (networkError?.name === "AbortError") {
      console.warn(
        `Gemini API request (${model}) timed out after ${timeoutMs}ms.`
      );
      return {
        apiResponse: { ok: false, status: 504 },
        responseData: {
          error: {
            message: `Request to ${model} timed out after ${
              timeoutMs / 1000
            }s.`,
          },
        },
      };
    }

    console.error(`Gemini network error (${model}):`, networkError);
    throw new GeminiAIError(
      `Unable to reach Gemini AI (${model}): ${
        networkError?.message || "network error"
      }`,
      502,
      "GEMINI_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const responseData = await apiResponse.json().catch(() => null);
  return { apiResponse, responseData };
}

function formatGeminiHttpError(status, responseData, model) {
  const remoteMessage = responseData?.error?.message?.trim() || "";

  if (status === 401 || status === 403) {
    return new GeminiAIError(
      `Gemini API key rejected: ${remoteMessage || `HTTP ${status}`}`,
      502,
      "GEMINI_AUTH_ERROR"
    );
  }

  if (status === 504) {
    return new GeminiAIError(
      remoteMessage ||
        "Gemini AI took too long to respond. Please try a shorter voice clip or smaller photo.",
      504,
      "GEMINI_TIMEOUT"
    );
  }

  if (status === 429 || status === 503) {
    return new GeminiAIError(
      remoteMessage
        ? `Gemini ${model} (HTTP ${status}): ${remoteMessage}`
        : "AI servers are busy right now. Please wait a few seconds and try again.",
      status,
      "AI_BUSY"
    );
  }

  if (status === 400) {
    return new GeminiAIError(
      remoteMessage
        ? `Gemini could not process this input: ${remoteMessage}`
        : "The uploaded media could not be processed by Gemini AI.",
      400,
      "BAD_INPUT"
    );
  }

  return new GeminiAIError(
    remoteMessage
      ? `Gemini AI error (${model}, HTTP ${status}): ${remoteMessage}`
      : `Gemini AI error (${model}, HTTP ${status}).`,
    502,
    "GEMINI_API_ERROR"
  );
}

async function executeWithRotation({ parts }) {
  const apiKeys = resolveApiKeys();
  if (apiKeys.length === 0) {
    throw new GeminiAIError(
      "GEMINI_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY"
    );
  }

  const configuredModel = (
    process.env.GEMINI_MODEL ||
    process.env.AI_MODEL ||
    ""
  )
    .trim()
    .replace(/^models\//i, "")
    .toLowerCase();
  const primaryModel = ALLOWED_GEMINI_MODELS.includes(configuredModel)
    ? configuredModel
    : DEFAULT_GEMINI_MODEL;

  let activeKey = apiKeys[0];
  let activeModel = primaryModel;
  const attempted = new Set([`${activeKey}::${activeModel}`]);

  let { apiResponse, responseData } = await callGeminiEndpoint({
    model: activeModel,
    apiKey: activeKey,
    parts,
  });

  if (
    !apiResponse.ok &&
    (RETRYABLE_STATUSES.has(apiResponse.status) ||
      ((apiResponse.status === 401 || apiResponse.status === 403) &&
        apiKeys.length > 1))
  ) {
    // Immediate zero-delay fallback strictly between ["gemini-3.5-flash-lite", "gemini-2.5-flash"]
    const fallbackModels = ALLOWED_GEMINI_MODELS.filter(
      (m) => m !== primaryModel
    );
    const immediateModels =
      apiResponse.status === 401 || apiResponse.status === 403
        ? [primaryModel, ...fallbackModels]
        : fallbackModels;

    const immediateQueue = buildRotationQueue(
      apiKeys,
      immediateModels,
      `${activeKey}::${activeModel}`
    );

    let fallbackAttempts = 0;
    for (const candidate of immediateQueue) {
      if (fallbackAttempts >= MAX_FALLBACK_ATTEMPTS) break;
      const sig = `${candidate.apiKey}::${candidate.model}`;
      if (attempted.has(sig)) continue;
      attempted.add(sig);
      fallbackAttempts += 1;

      console.warn(
        `Gemini immediate fallback ${fallbackAttempts} (${activeModel} -> ${candidate.model}) after HTTP ${apiResponse.status}.`
      );

      activeKey = candidate.apiKey;
      activeModel = candidate.model;

      ({ apiResponse, responseData } = await callGeminiEndpoint({
        model: activeModel,
        apiKey: activeKey,
        parts,
      }));

      if (apiResponse.ok || apiResponse.status === 400) {
        break;
      }
    }
  }

  if (!apiResponse.ok) {
    console.error("Gemini API error:", activeModel, apiResponse.status, responseData);
    throw formatGeminiHttpError(apiResponse.status, responseData, activeModel);
  }

  const candidateText =
    responseData?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || "")
      .join("")
      .trim() || "";

  if (!candidateText) {
    const reason =
      responseData?.promptFeedback?.blockReason ||
      responseData?.candidates?.[0]?.finishReason ||
      "";
    throw new GeminiAIError(
      reason
        ? `Gemini returned no content (${reason}). Please try again.`
        : "Gemini returned an empty response. Please try again.",
      502,
      "EMPTY_RESPONSE"
    );
  }

  try {
    return JSON.parse(stripMarkdownFences(candidateText));
  } catch {
    console.error("Invalid JSON from Gemini:", candidateText);
    throw new GeminiAIError(
      "AI response could not be parsed cleanly. Please try again.",
      502,
      "INVALID_AI_JSON"
    );
  }
}

/**
 * Extracts structured interactive fields from a photo of a blank paper form.
 */
export async function extractFormFieldsFromImage(base64Image, mimeType = "image/jpeg") {
  const cleanBase64 = stripDataUrlPrefix(base64Image);
  if (!cleanBase64 || cleanBase64.length < 50) {
    throw new GeminiAIError(
      "Uploaded image data is empty or invalid.",
      400,
      "INVALID_IMAGE"
    );
  }

  const prompt = `You are BolForm AI, an intelligent paper-form digitizer for English and Urdu forms.
Inspect the uploaded photo:
1. First decide if it is a blank or printed form/application/registration sheet ("isForm": true or false).
   - If it is clearly NOT a form (e.g., a selfie, food, scenery, random object), set "isForm": false and provide "rejectionReason".
2. If it IS a form ("isForm": true):
   - Extract "title" (in English) and "titleUrdu" (natural Urdu translation in اردو).
   - Extract all fillable "fields" in top-to-bottom order. For each field return:
     * "id": short unique snake_case key (e.g., "full_name", "phone_number", "date_of_birth")
     * "label": clean English field label
     * "labelUrdu": clear Urdu script (اردو) label
     * "section": optional section or table group header if the form organizes fields into sections or tables (e.g., "Applicant Details", "Academic Record Table"), else ""
     * "type": one of "text", "number", "date", "email", "tel", "textarea", "select", "checkbox"
       - Use "checkbox" for single yes/no tick-boxes (e.g. "Hostel Required", "Agree to Terms").
       - Use "select" with "options" when multiple mutually exclusive checkboxes/radio options exist (e.g. Gender: Male / Female).
     * "required": boolean (true if marked with * or essential like name/contact, else false)
     * "options": array of option strings ONLY if type is "select", else []

Return ONLY valid JSON matching:
When NOT a form:
{
  "isForm": false,
  "rejectionReason": "string"
}
When it IS a form:
{
  "isForm": true,
  "title": "string",
  "titleUrdu": "string",
  "fields": [
    {
      "id": "string",
      "label": "string",
      "labelUrdu": "string",
      "section": "string",
      "type": "text" | "number" | "date" | "email" | "tel" | "textarea" | "select" | "checkbox",
      "required": true,
      "options": []
    }
  ]
}`;

  const parsedJson = await executeWithRotation({
    parts: [
      { text: prompt },
      {
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      },
    ],
  });

  if (parsedJson && parsedJson.isForm === false) {
    const rejected = extractRejectedSchema.safeParse(parsedJson);
    throw new GeminiAIError(
      rejected.success
        ? rejected.data.rejectionReason
        : "This image does not appear to be a form.",
      400,
      "NOT_A_FORM"
    );
  }

  const validated = extractAcceptedSchema.safeParse(parsedJson);
  if (!validated.success || validated.data.fields.length === 0) {
    throw new GeminiAIError(
      "Could not detect clear form fields in this photo. Please try a sharper, well-lit photo.",
      400,
      "NO_FIELDS_FOUND"
    );
  }

  const usedIds = new Set();
  const normalizedFields = validated.data.fields.map((field, idx) => {
    let candidateId = sanitizeFieldId(field.id || field.label, idx);
    while (usedIds.has(candidateId)) {
      candidateId = `${candidateId}_${idx + 1}`;
    }
    usedIds.add(candidateId);

    const options =
      field.type === "select" && field.options.length > 0 ? field.options : [];
    const finalType =
      field.type === "select" && options.length === 0 ? "text" : field.type;

    return {
      id: candidateId,
      label: field.label,
      labelUrdu: field.labelUrdu,
      section: field.section || "",
      type: finalType,
      required: field.required,
      options,
    };
  });

  return {
    title: validated.data.title,
    titleUrdu: validated.data.titleUrdu,
    fields: normalizedFields,
  };
}

/**
 * Fills target form fields from English, Urdu, or Roman Urdu voice/audio while preserving prior values.
 */
export async function fillFormFromVoice({
  fields,
  currentValues = {},
  transcript = "",
  audioBase64 = "",
  audioMimeType = "audio/webm",
}) {
  const cleanAudio = audioBase64 ? stripDataUrlPrefix(audioBase64) : "";
  const cleanTranscript = String(transcript || "").trim();

  if (!cleanTranscript && (!cleanAudio || cleanAudio.length < 30)) {
    throw new GeminiAIError(
      "Please speak clearly or enter a transcript before submitting.",
      400,
      "EMPTY_VOICE_INPUT"
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const schemaSummary = fields.map((f) => ({
    id: f.id,
    label: f.label,
    labelUrdu: f.labelUrdu || "",
    type: f.type,
    required: Boolean(f.required),
    options: Array.isArray(f.options) ? f.options : [],
  }));

  const prompt = `You are BolForm AI, a multilingual smart form-filling assistant fluent in English, Urdu (اردو), and Roman Urdu (for example: "Mera naam Zain hai, phone number 0300-1234567 likh dein, age 24 hai").
Today's date is ${todayIso}.

Target Form Schema:
${JSON.stringify(schemaSummary, null, 2)}

Already-Filled Values (MUST BE PRESERVED unless the user explicitly corrects or updates that specific field):
${JSON.stringify(currentValues, null, 2)}

${cleanTranscript ? `User Speech Transcript:\n"${cleanTranscript}"\n` : "Listen carefully to the attached voice audio recording (which may mix Urdu, Roman Urdu, and English)."}

Rules:
1. Extract every value mentioned by the user and map it to the matching field "id" from the Target Form Schema.
2. NEVER erase or overwrite already-filled values unless the user explicitly states a new/corrected value for that field.
3. Format dates as "YYYY-MM-DD" when field type is "date" (understand relative words like "today" / "aaj" = ${todayIso}).
4. For "select" fields, pick the closest matching value from that field's "options" array.
5. For "number" fields, output clean numeric strings (e.g., "24").
6. After merging your new extractions with Already-Filled Values, check which "required: true" fields are still empty, and mention them clearly in:
   - "feedbackEnglish": 1-2 short sentences confirming what was filled and listing any remaining missing required fields.
   - "feedbackUrdu": 1-2 short sentences in natural Urdu script (اردو) confirming what was filled and listing any remaining missing required fields.

Return ONLY valid JSON:
{
  "values": {
    "field_id": "extracted or preserved value"
  },
  "confidence": 90,
  "feedbackEnglish": "string",
  "feedbackUrdu": "string"
}`;

  const parts = [{ text: prompt }];
  const resolvedAudioMime = audioMimeType || "audio/webm";
  if (cleanAudio && cleanAudio.length >= 30) {
    parts.push({
      inlineData: {
        mimeType: resolvedAudioMime,
        data: cleanAudio,
      },
    });
  }

  const parsedJson = await executeWithRotation({ parts });
  const validated = fillResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiAIError(
      "Could not map your speech to the form fields. Please try speaking again.",
      502,
      "SCHEMA_MISMATCH"
    );
  }

  const allowedIds = new Set(fields.map((f) => f.id));
  const mergedValues = {};

  for (const field of fields) {
    const existing =
      typeof currentValues?.[field.id] === "string"
        ? currentValues[field.id]
        : "";
    const incoming =
      typeof validated.data.values?.[field.id] === "string"
        ? validated.data.values[field.id]
        : "";

    let chosen = incoming || existing;
    if (
      field.type === "select" &&
      Array.isArray(field.options) &&
      field.options.length > 0 &&
      chosen
    ) {
      const exactMatch = field.options.find(
        (opt) => opt.toLowerCase() === chosen.toLowerCase()
      );
      if (exactMatch) {
        chosen = exactMatch;
      }
    }

    if (chosen && allowedIds.has(field.id)) {
      mergedValues[field.id] = chosen;
    } else {
      mergedValues[field.id] = "";
    }
  }

  const missingRequired = fields.filter(
    (f) => f.required && !String(mergedValues[f.id] || "").trim()
  );

  let feedbackEnglish = validated.data.feedbackEnglish;
  let feedbackUrdu = validated.data.feedbackUrdu;

  if (missingRequired.length > 0 && !feedbackEnglish.toLowerCase().includes("missing")) {
    const missingLabelsEn = missingRequired.map((f) => f.label).join(", ");
    const missingLabelsUr = missingRequired
      .map((f) => f.labelUrdu || f.label)
      .join("، ");
    feedbackEnglish = `${feedbackEnglish} Missing required fields: ${missingLabelsEn}.`;
    feedbackUrdu = `${feedbackUrdu} باقی ضروری خانے: ${missingLabelsUr}۔`;
  }

  return {
    values: mergedValues,
    confidence: validated.data.confidence,
    feedbackEnglish,
    feedbackUrdu,
    missingRequiredIds: missingRequired.map((f) => f.id),
  };
}

const LANGUAGE_LABELS = {
  en: "English",
  ur: "Urdu",
  "roman-ur": "Roman Urdu",
  mixed: "Mixed Urdu + English",
};

const ROMAN_URDU_HINT_RE =
  /\b(mera|meri|mere|naam|walid|shohar|umar|saal|pata|ilaqa|shehar|pind|shikayat|bimari|bukhar|dard|galay|likho|likh|dein|ghalat|theek|hai|hain|aur|mein|ka|ki|ke|se|kya|karo|bhai|janab)\b/i;

function detectLanguageFallback(transcript = "", hasImage = false) {
  const text = String(transcript || "").trim();
  if (!text) {
    return {
      primary: "en",
      label: hasImage ? "English" : "English",
      isCodeSwitched: false,
    };
  }

  const hasUrduScript = /[\u0600-\u06FF]/.test(text);
  const hasLatinWords = /[A-Za-z]{2,}/.test(text);
  const hasRomanUrdu = ROMAN_URDU_HINT_RE.test(text);

  if (hasUrduScript && hasLatinWords) {
    return {
      primary: "mixed",
      label: LANGUAGE_LABELS.mixed,
      isCodeSwitched: true,
    };
  }
  if (hasUrduScript) {
    return {
      primary: "ur",
      label: LANGUAGE_LABELS.ur,
      isCodeSwitched: false,
    };
  }
  if (hasRomanUrdu) {
    const englishTechnicalWords =
      /\b(email|phone|number|address|city|date|name|father|age|gender|program|account|current|savings|symptoms|fever|pain|department|apply|applying|experience|skills|change|correct)\b/i.test(
        text
      );
    if (englishTechnicalWords) {
      return {
        primary: "mixed",
        label: LANGUAGE_LABELS.mixed,
        isCodeSwitched: true,
      };
    }
    return {
      primary: "roman-ur",
      label: LANGUAGE_LABELS["roman-ur"],
      isCodeSwitched: false,
    };
  }

  return {
    primary: "en",
    label: LANGUAGE_LABELS.en,
    isCodeSwitched: false,
  };
}

/**
 * Multilingual voice + CNIC OCR autofill engine supporting evidence-based confidence, language detection, and validation.
 */
export async function autofillFormWithGemini({
  transcript = "",
  imageBase64 = "",
  mimeType = "image/jpeg",
  audioBase64 = "",
  audioMimeType = "audio/webm",
  formSchema = [],
  currentFormData = {},
  targetFieldId = "",
  targetFieldLabel = "",
  assistantContext = "",
}) {
  const cleanTranscript = String(transcript || "").trim();
  const cleanImage = imageBase64 ? stripDataUrlPrefix(imageBase64) : "";
  const cleanAudio = audioBase64 ? stripDataUrlPrefix(audioBase64) : "";
  const resolvedAudioMime =
    audioMimeType ||
    (typeof mimeType === "string" && mimeType.startsWith("audio/")
      ? mimeType
      : "audio/webm");

  if (
    !cleanTranscript &&
    (!cleanImage || cleanImage.length < 50) &&
    (!cleanAudio || cleanAudio.length < 30)
  ) {
    throw new GeminiAIError(
      "Please provide speech, a transcript, or a CNIC photo to autofill.",
      400,
      "EMPTY_AUTOFILL_INPUT"
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const schemaSummary = formSchema.map((f) => ({
    id: f.id,
    label: f.label,
    labelRomanUrdu: f.labelRomanUrdu || "",
    section: f.section || "",
    type: f.type,
    required: Boolean(f.required),
    options: Array.isArray(f.options) ? f.options : [],
  }));

  const targetField = targetFieldId
    ? formSchema.find((f) => f.id === targetFieldId) || null
    : null;
  const targetFieldInstruction = targetField
    ? `CONVERSATIONAL TARGET FIELD:
The assistant just asked the user specifically for "${targetFieldLabel || targetField.label}" (field id: "${targetField.id}", type: "${targetField.type}"${
        Array.isArray(targetField.options) && targetField.options.length > 0
          ? `, options: ${JSON.stringify(targetField.options)}`
          : ""
      }).${assistantContext ? ` Context: ${assistantContext}.` : ""}
Treat short or one-word replies (e.g., "Lahore", "Male", "Yes", "No", "22", "0300-1234567") as the direct answer for "${targetField.id}" with high confidence when clear, while also extracting any other fields mentioned in the same utterance.\n`
    : "";

  const prompt = `You are BolForm AI, an expert Pakistani multilingual form-filling assistant.
Today's date is ${todayIso}.

Active Form Schema:
${JSON.stringify(schemaSummary, null, 2)}

Current Form Data (preserve all existing values unless the user explicitly asks to correct or overwrite them):
${JSON.stringify(currentFormData, null, 2)}

${targetFieldInstruction}${cleanTranscript ? `User Input Transcript:\n"${cleanTranscript}"\n` : ""}
${cleanImage ? "An image (such as a Pakistani CNIC card) is attached. Extract Pakistani CNIC fields carefully: Name, Father/Husband Name, 13-digit CNIC formatted as XXXXX-XXXXXXX-X, DOB/Age (calculate Age in years from DOB if an age field exists), Gender, and Address/City, mapping them onto matching schema fields." : ""}
${cleanAudio ? "A voice recording is attached. Listen carefully across English, Urdu, Roman Urdu, Punjabi, and Saraiki." : ""}

STRICT RULES:
1. Multilingual & Code-Switching: Understand English, Urdu (اردو), Roman Urdu, Punjabi, Saraiki, and mixed sentences (e.g., "Mera father ka naam Muhammad Aslam hai", "Mera pind Multan ae").
2. Automatic Language Detection: Identify the user's input language accurately in "detectedLanguage":
   - "primary": one of "en" (pure English), "ur" (Urdu script/spoken Urdu), "roman-ur" (Roman Urdu), or "mixed" (Mixed Urdu + English code-switching).
   - "label": human-readable label such as "English", "Urdu", "Roman Urdu", or "Mixed Urdu + English".
   - "isCodeSwitched": boolean (true if the user mixed Urdu/Punjabi/Saraiki with English).
3. Smart Voice Correction: If the user says a field is wrong or asks to change a value (e.g., "Naam ghalat hai, Zain likho", "Change phone to 03001234567"), include ONLY that updated/new field in "updatedFields" and NEVER wipe or alter unrelated fields in Current Form Data. Only populate fields backed by actual evidence in the input.
4. Evidence-Based Confidence Scoring: For EVERY field included in "updatedFields", include a matching entry in "fieldEvidence" with:
   - "rawConfidence": number between 0.0 and 1.0 reflecting actual acoustic, transcript, or OCR clarity (e.g., 0.95 for clear unambiguous match, 0.72 for moderate clarity, <=0.55 if truncated, noisy, blurred, or inferred/guessed). Never invent arbitrary identical numbers.
   - "reason": short 3-8 word explanation of the evidence (e.g., "Clear spoken name", "Partial phone digits heard", "Extracted from CNIC front").
   - "isUncertain": boolean (true if ambiguous, blurry, noisy, or guessed).
5. Pakistani Auto-Formatting:
   - Format CNIC strictly as XXXXX-XXXXXXX-X (13 digits with dashes).
   - Format Pakistani mobile numbers strictly as 03XX-XXXXXXX.
   - Capitalize personal names and city names properly in Title Case.
   - For "select" fields, return the closest exact option from that field's "options" array.
   - For "checkbox" fields, return "Yes" or "No".
   - For "date" fields, format as YYYY-MM-DD.
6. Structured JSON Output: Return ONLY valid JSON matching:
{
  "updatedFields": {
    "fieldId": "formatted value"
  },
  "fieldEvidence": {
    "fieldId": {
      "rawConfidence": 0.94,
      "reason": "Clear spoken value",
      "isUncertain": false
    }
  },
  "detectedLanguage": {
    "primary": "mixed",
    "label": "Mixed Urdu + English",
    "isCodeSwitched": true
  },
  "missingRequiredFields": ["label or id of required fields still empty after applying updatedFields"],
  "confirmationMessage": "Short polite confirmation in the user's detected language (Urdu/Roman Urdu if Urdu/Roman Urdu/Mixed; English if English) summarizing what was filled or updated."
}`;

  const parts = [{ text: prompt }];
  if (cleanImage && cleanImage.length >= 50) {
    parts.push({
      inlineData: {
        mimeType: mimeType || "image/jpeg",
        data: cleanImage,
      },
    });
  }
  if (cleanAudio && cleanAudio.length >= 30) {
    parts.push({
      inlineData: {
        mimeType: resolvedAudioMime,
        data: cleanAudio,
      },
    });
  }

  const parsedJson = await executeWithRotation({ parts });
  const validated = autofillResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiAIError(
      "Could not parse autofill updates cleanly. Please try again.",
      502,
      "SCHEMA_MISMATCH"
    );
  }

  const updatedFields = applyPakistaniFieldFormatting(
    formSchema,
    validated.data.updatedFields
  );

  const fieldConfidence = calibrateFieldConfidence({
    fields: formSchema,
    updatedFields,
    fieldEvidence: validated.data.fieldEvidence,
  });

  const fallbackLang = detectLanguageFallback(
    cleanTranscript,
    Boolean(cleanImage && cleanImage.length >= 50)
  );
  const rawLang = validated.data.detectedLanguage;
  const detectedPrimary = rawLang?.primary || fallbackLang.primary;
  const detectedLanguage = {
    primary: detectedPrimary,
    label:
      rawLang?.label ||
      LANGUAGE_LABELS[detectedPrimary] ||
      fallbackLang.label,
    isCodeSwitched:
      typeof rawLang?.isCodeSwitched === "boolean"
        ? rawLang.isCodeSwitched || detectedPrimary === "mixed"
        : detectedPrimary === "mixed",
  };

  const mergedData = {
    ...currentFormData,
    ...updatedFields,
  };

  const missingRequiredFields = formSchema
    .filter((f) => f.required && !String(mergedData?.[f.id] || "").trim())
    .map((f) => f.label);

  const validationIssues = detectFormValidationIssues(formSchema, mergedData);

  let confirmationMessage = validated.data.confirmationMessage;
  if (
    detectedLanguage.primary !== "en" &&
    !/kya yeh maloomat theek hain\??$|کیا یہ معلومات ٹھیک ہیں[؟?]?$/i.test(
      confirmationMessage.trim()
    )
  ) {
    confirmationMessage = `${confirmationMessage.replace(/[.\s]+$/, "")}. Kya yeh maloomat theek hain?`;
  }

  return {
    updatedFields,
    fieldConfidence,
    detectedLanguage,
    validationIssues,
    missingRequiredFields,
    confirmationMessage,
  };
}
