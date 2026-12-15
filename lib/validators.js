import { z } from "zod";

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
  type: z
    .enum(["text", "number", "date", "email", "tel", "textarea", "select"])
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
        typeof v === "string" && v.trim() ? v.trim().split(";")[0] : "audio/webm"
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
});

export const formSubmissionUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    titleUrdu: z.string().trim().max(160).optional(),
    fields: z.array(formFieldInputSchema).min(1).optional(),
    values: z.record(z.string(), z.string()).optional(),
    status: z.enum(["completed", "draft"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });
