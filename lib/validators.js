import { z } from "zod";
import {
  CNIC_REGEX,
  EMAIL_REGEX,
  PAK_PHONE_REGEX,
  hasEmailDomainTypo,
} from "./formatters.js";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name cannot exceed 80 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const formFieldInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(160),
  labelRomanUrdu: z.string().trim().max(160).optional().default(""),
  labelUrdu: z.string().trim().max(160).optional().default(""),
  placeholder: z.string().trim().max(200).optional().default(""),
  section: z.string().trim().max(120).optional().default(""),
  type: z
    .enum([
      "text",
      "number",
      "date",
      "email",
      "tel",
      "textarea",
      "select",
      "checkbox",
    ])
    .optional()
    .default("text"),
  required: z.boolean().optional().default(false),
  options: z.array(z.string().trim().max(120)).optional().default([]),
});

export const extractFormRequestSchema = z.object({
  imageBase64: z
    .string()
    .trim()
    .min(50, "Please upload a valid blank form image.")
    .max(5_800_000, "Image size exceeds the 4MB upload limit."),
  mimeType: z
    .enum(["image/jpeg", "image/png", "image/webp"])
    .optional()
    .default("image/jpeg"),
});

export const fillFormRequestSchema = z
  .object({
    fields: z
      .array(formFieldInputSchema)
      .min(1, "At least one form field is required."),
    currentValues: z.record(z.string(), z.string()).optional().default({}),
    transcript: z.string().trim().max(8000).optional().default(""),
    audioBase64: z.string().trim().max(10_000_000).optional().default(""),
    audioMimeType: z
      .string()
      .trim()
      .max(80)
      .optional()
      .default("audio/webm"),
  })
  .refine(
    (data) => Boolean(data.transcript?.trim() || data.audioBase64?.trim()),
    {
      message: "Please record voice audio or enter a speech transcript.",
    }
  );

export const autofillRequestSchema = z
  .object({
    transcript: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
    imageBase64: z
      .string()
      .max(5_800_000, "CNIC image exceeds the 4MB upload limit.")
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
    mimeType: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" && v.trim() ? v.trim() : "image/jpeg")),
    audioBase64: z
      .string()
      .max(10_000_000, "Voice recording exceeds maximum size limit.")
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
    audioMimeType: z
      .string()
      .nullable()
      .optional()
      .transform((v) =>
        typeof v === "string" && v.trim() ? v.trim().split(";")[0] : ""
      ),
    formSchema: z
      .array(formFieldInputSchema)
      .min(1, "Active form schema must contain at least one field."),
    currentFormData: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]).nullable().optional())
      .nullable()
      .optional()
      .transform((obj) => {
        const out = {};
        if (!obj || typeof obj !== "object") return out;
        for (const [k, v] of Object.entries(obj)) {
          if (v !== null && v !== undefined) {
            out[k] = String(v);
          }
        }
        return out;
      }),
    targetFieldId: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
    targetFieldLabel: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
    assistantContext: z
      .string()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (typeof v === "string" ? v.trim() : "")),
  })
  .refine(
    (data) =>
      Boolean(
        data.transcript?.trim() ||
          data.imageBase64?.trim() ||
          data.audioBase64?.trim()
      ),
    {
      message:
        "Please provide voice speech, a transcript, or a CNIC image to autofill.",
    }
  );

export const aiFieldConfidenceItemSchema = z.object({
  score: z.number().min(0).max(100),
  tier: z.enum(["high", "medium", "low"]),
  uncertain: z.boolean(),
  reason: z.string().trim().max(240).optional().default(""),
  source: z.enum(["ai", "manual"]).optional().default("ai"),
});

export const aiMetadataSchema = z
  .object({
    detectedLanguage: z
      .object({
        primary: z.enum(["en", "ur", "roman-ur", "mixed"]),
        label: z.string().trim().max(80),
        isCodeSwitched: z.boolean().optional().default(false),
      })
      .nullable()
      .optional(),
    averageConfidence: z.number().min(0).max(100).nullable().optional(),
    fieldConfidence: z
      .record(z.string(), aiFieldConfidenceItemSchema)
      .optional()
      .default({}),
  })
  .nullable()
  .optional();

export const formSubmissionCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Form title is required.")
    .max(160, "Form title is too long."),
  titleUrdu: z.string().trim().max(160).optional().default(""),
  templateId: z.string().trim().max(80).optional().default("custom"),
  sourceType: z
    .enum(["template", "scanned", "custom"])
    .optional()
    .default("template"),
  fields: z
    .array(formFieldInputSchema)
    .min(1, "Form must contain at least one field."),
  values: z.record(z.string(), z.string()).optional().default({}),
  status: z.enum(["completed", "draft"]).optional().default("completed"),
  aiMetadata: aiMetadataSchema,
  completionTimeSeconds: z.number().min(0).max(86400).nullable().optional(),
});

export const formSubmissionUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    titleUrdu: z.string().trim().max(160).optional(),
    fields: z.array(formFieldInputSchema).min(1).optional(),
    values: z.record(z.string(), z.string()).optional(),
    status: z.enum(["completed", "draft"]).optional(),
    aiMetadata: aiMetadataSchema,
    completionTimeSeconds: z.number().min(0).max(86400).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const privacyDeleteSchema = z.object({
  scope: z.enum(["history", "account"]),
});

/**
 * Calibrates Gemini's raw per-field confidence (0..1) using deterministic Pakistani format & option rules.
 */
export function calibrateFieldConfidence({
  fields = [],
  updatedFields = {},
  fieldEvidence = {},
}) {
  const fieldMap = new Map(fields.map((f) => [f.id, f]));
  const result = {};

  for (const [fieldId, rawVal] of Object.entries(updatedFields || {})) {
    const field = fieldMap.get(fieldId);
    const value = String(rawVal ?? "").trim();
    if (!field || !value) continue;

    const evidence = fieldEvidence?.[fieldId] || {};
    const rawConf =
      typeof evidence.rawConfidence === "number" &&
      !Number.isNaN(evidence.rawConfidence)
        ? Math.max(0, Math.min(1, evidence.rawConfidence))
        : 0.8;
    const modelUncertain = Boolean(evidence.isUncertain);
    let reason = String(evidence.reason || "").trim();

    let calibrated = rawConf;
    let uncertain = modelUncertain;
    const idAndLabel = `${field.id} ${field.label || ""}`.toLowerCase();

    if (idAndLabel.includes("cnic") || idAndLabel.includes("b-form") || idAndLabel.includes("b_form")) {
      if (CNIC_REGEX.test(value)) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.94);
          reason = reason || "Matches 13-digit XXXXX-XXXXXXX-X CNIC format";
        }
      } else {
        calibrated = Math.min(rawConf, 0.48);
        uncertain = true;
        reason = reason || "Incomplete CNIC digits; verify manually";
      }
    } else if (field.type === "tel" || idAndLabel.includes("phone") || idAndLabel.includes("mobile")) {
      if (PAK_PHONE_REGEX.test(value)) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.93);
          reason = reason || "Matches Pakistani 03XX-XXXXXXX mobile format";
        }
      } else {
        calibrated = Math.min(rawConf, 0.5);
        uncertain = true;
        reason = reason || "Non-standard or truncated phone digits";
      }
    } else if (field.type === "email") {
      if (EMAIL_REGEX.test(value) && !hasEmailDomainTypo(value)) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.92);
          reason = reason || "Valid email syntax";
        }
      } else {
        calibrated = Math.min(rawConf, 0.52);
        uncertain = true;
        reason = reason || "Email syntax or domain needs review";
      }
    } else if (
      field.type === "select" &&
      Array.isArray(field.options) &&
      field.options.length > 0
    ) {
      const exactOption = field.options.some(
        (opt) => opt.toLowerCase() === value.toLowerCase()
      );
      if (exactOption) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.91);
          reason = reason || "Matched predefined dropdown option";
        }
      } else {
        calibrated = Math.min(rawConf, 0.54);
        uncertain = true;
        reason = reason || "Did not match an exact dropdown option";
      }
    } else if (field.type === "date") {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.9);
          reason = reason || "Valid ISO date format";
        }
      } else {
        calibrated = Math.min(rawConf, 0.52);
        uncertain = true;
        reason = reason || "Date format needs verification";
      }
    } else if (field.type === "checkbox") {
      if (value === "Yes" || value === "No") {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.92);
          reason = reason || "Resolved Yes/No checkbox answer";
        }
      } else {
        calibrated = Math.min(rawConf, 0.55);
        uncertain = true;
        reason = reason || "Ambiguous checkbox value; please confirm Yes or No";
      }
    } else if (field.type === "number") {
      if (/^-?\d+(\.\d+)?$/.test(value)) {
        if (!modelUncertain) {
          calibrated = Math.max(rawConf, 0.86);
        }
      } else {
        calibrated = Math.min(rawConf, 0.5);
        uncertain = true;
        reason = reason || "Non-numeric value extracted for number field";
      }
    }

    if (modelUncertain) {
      calibrated = Math.min(calibrated, 0.55);
      uncertain = true;
      reason = reason || "Flagged uncertain from audio/OCR evidence";
    }

    const score = Math.max(0, Math.min(100, Math.round(calibrated * 100)));
    if (score < 60) {
      uncertain = true;
    }
    const tier = score >= 85 ? "high" : score >= 60 ? "medium" : "low";

    result[fieldId] = {
      score,
      tier,
      uncertain,
      reason: reason || (tier === "high" ? "Clear evidence in input" : "Please review extracted value"),
      source: "ai",
    };
  }

  return result;
}
