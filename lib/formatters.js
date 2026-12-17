/**
 * Regex patterns for deterministic Pakistani field validation.
 */
export const CNIC_REGEX = /^\d{5}-\d{7}-\d$/;
export const PAK_PHONE_REGEX = /^03\d{2}-\d{7}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COMMON_EMAIL_DOMAIN_TYPOS = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cmo": "gmail.com",
  "gmail.ocm": "gmail.com",
  "gmail.comm": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "hotmal.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
};

/**
 * Formats a 13-digit Pakistani CNIC string as XXXXX-XXXXXXX-X.
 */
export function formatPakistaniCnic(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 13) {
    return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
  }
  return raw;
}

/**
 * Formats Pakistani mobile numbers as 03XX-XXXXXXX (handles +92 / 92 / 0092 / 3XX prefixes).
 */
export function formatPakistaniPhone(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0092") && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith("92") && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith("3") && digits.length === 10) {
    digits = `0${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("03")) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return raw;
}

/**
 * Capitalizes personal names and city names properly in Title Case.
 */
export function formatTitleCase(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return raw
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 1) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

const NAME_OR_CITY_FIELD_RE = /(name|city|father|husband|applicant|student|patient|complainant)/i;
const CNIC_FIELD_RE = /(cnic|b[-_\s]?form|shanakhti)/i;
const PHONE_FIELD_RE = /(phone|mobile|cell|contact|rabta|whatsapp)/i;
const APPLICANT_NAME_RE = /^(patient|student|complainant|applicant|full)_?name$|^fullName$|^patientName$|^studentName$|^complainantName$|^applicantName$/i;
const GUARDIAN_NAME_RE = /(father|husband|guardian|walid|shohar)/i;

/**
 * Suggests a formatted Pakistani phone number (03XX-XXXXXXX) if digits are recoverable.
 */
export function suggestPhoneFix(value) {
  const raw = String(value || "").trim();
  if (!raw || PAK_PHONE_REGEX.test(raw)) return null;
  const formatted = formatPakistaniPhone(raw);
  if (PAK_PHONE_REGEX.test(formatted) && formatted !== raw) {
    return formatted;
  }
  return null;
}

/**
 * Suggests a formatted 13-digit Pakistani CNIC (XXXXX-XXXXXXX-X) if recoverable.
 */
export function suggestCnicFix(value) {
  const raw = String(value || "").trim();
  if (!raw || CNIC_REGEX.test(raw)) return null;
  const formatted = formatPakistaniCnic(raw);
  if (CNIC_REGEX.test(formatted) && formatted !== raw) {
    return formatted;
  }
  return null;
}

/**
 * Suggests a corrected email address for whitespace or common domain/TLD typos.
 */
export function suggestEmailFix(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const cleaned = raw.replace(/\s+/g, "").toLowerCase();
  const atIndex = cleaned.indexOf("@");
  if (atIndex <= 0 || atIndex === cleaned.length - 1) return null;

  const localPart = cleaned.slice(0, atIndex);
  let domainPart = cleaned.slice(atIndex + 1);

  if (/\.(con|cmo|ocm|comm)$/i.test(domainPart)) {
    domainPart = domainPart.replace(/\.(con|cmo|ocm|comm)$/i, ".com");
  }
  if (COMMON_EMAIL_DOMAIN_TYPOS[domainPart]) {
    domainPart = COMMON_EMAIL_DOMAIN_TYPOS[domainPart];
  }

  const candidate = `${localPart}@${domainPart}`;
  if (candidate !== raw && EMAIL_REGEX.test(candidate) && !hasEmailDomainTypo(candidate)) {
    return candidate;
  }
  return null;
}

export function hasEmailDomainTypo(email) {
  const parts = String(email || "").trim().toLowerCase().split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];
  return Boolean(
    COMMON_EMAIL_DOMAIN_TYPOS[domain] || /\.(con|cmo|ocm|comm)$/i.test(domain)
  );
}

/**
 * Applies deterministic Pakistani formatting rules to extracted/updated field values.
 */
export function applyPakistaniFieldFormatting(fields = [], rawUpdates = {}) {
  const formatted = {};
  const fieldMap = new Map(fields.map((f) => [f.id, f]));

  for (const [fieldId, rawVal] of Object.entries(rawUpdates || {})) {
    const field = fieldMap.get(fieldId);
    if (!field) continue;

    const strVal = String(rawVal ?? "").trim();
    if (!strVal) continue;

    if (field.type === "checkbox") {
      const lower = strVal.toLowerCase();
      if (["yes", "true", "1", "checked", "haan", "ji"].includes(lower)) {
        formatted[fieldId] = "Yes";
      } else if (["no", "false", "0", "unchecked", "nahi", "nahin"].includes(lower)) {
        formatted[fieldId] = "No";
      } else {
        formatted[fieldId] = strVal;
      }
    } else if (CNIC_FIELD_RE.test(fieldId) || CNIC_FIELD_RE.test(field.label || "")) {
      formatted[fieldId] = formatPakistaniCnic(strVal);
    } else if (field.type === "tel" || PHONE_FIELD_RE.test(fieldId)) {
      formatted[fieldId] = formatPakistaniPhone(strVal);
    } else if (
      field.type === "select" &&
      Array.isArray(field.options) &&
      field.options.length > 0
    ) {
      const matched = field.options.find(
        (opt) => opt.toLowerCase() === strVal.toLowerCase()
      );
      formatted[fieldId] = matched || strVal;
    } else if (field.type === "email") {
      formatted[fieldId] = strVal.toLowerCase();
    } else if (field.type === "text" && NAME_OR_CITY_FIELD_RE.test(fieldId)) {
      formatted[fieldId] = formatTitleCase(strVal);
    } else {
      formatted[fieldId] = strVal;
    }
  }

  return formatted;
}

/**
 * Runs smart deterministic format, consistency, and completeness checks across form values.
 */
export function detectFormValidationIssues(fields = [], values = {}) {
  const issues = [];
  const phoneEntries = [];
  let applicantNameEntry = null;
  let guardianNameEntry = null;

  for (const field of fields) {
    const rawVal = String(values?.[field.id] ?? "").trim();
    const idAndLabel = `${field.id} ${field.label || ""}`;

    if (field.required && !rawVal) {
      issues.push({
        id: `missing:${field.id}`,
        fieldId: field.id,
        fieldLabel: field.label,
        severity: "warning",
        type: "missing_required",
        message: `${field.label} is required and still empty.`,
      });
      continue;
    }

    if (!rawVal) continue;

    if (field.type === "tel" || PHONE_FIELD_RE.test(idAndLabel)) {
      const digits = rawVal.replace(/\D/g, "");
      phoneEntries.push({ field, rawVal, digits });

      if (!PAK_PHONE_REGEX.test(rawVal)) {
        const suggestedValue = suggestPhoneFix(rawVal);
        issues.push({
          id: `phone:${field.id}`,
          fieldId: field.id,
          fieldLabel: field.label,
          severity: "error",
          type: "invalid_phone",
          message: suggestedValue
            ? `${field.label} ("${rawVal}") should use 03XX-XXXXXXX format.`
            : `${field.label} ("${rawVal}") is not a valid 11-digit Pakistani mobile number (03XX-XXXXXXX).`,
          ...(suggestedValue
            ? {
                suggestedValue,
                suggestedLabel: `Format as ${suggestedValue}`,
              }
            : {}),
        });
      }
    }

    if (field.type === "email" || /email/i.test(idAndLabel)) {
      const validSyntax = EMAIL_REGEX.test(rawVal);
      const domainTypo = hasEmailDomainTypo(rawVal);
      if (!validSyntax || domainTypo) {
        const suggestedValue = suggestEmailFix(rawVal);
        let message = `${field.label} ("${rawVal}") does not look like a valid email address.`;
        if (!rawVal.includes("@")) {
          message = `${field.label} ("${rawVal}") is missing an "@" symbol.`;
        } else if (suggestedValue) {
          message = `${field.label} ("${rawVal}") looks like a typo — did you mean ${suggestedValue}?`;
        }
        issues.push({
          id: `email:${field.id}`,
          fieldId: field.id,
          fieldLabel: field.label,
          severity: "error",
          type: "invalid_email",
          message,
          ...(suggestedValue
            ? {
                suggestedValue,
                suggestedLabel: `Change to ${suggestedValue}`,
              }
            : {}),
        });
      }
    }

    if (CNIC_FIELD_RE.test(idAndLabel)) {
      if (!CNIC_REGEX.test(rawVal)) {
        const digits = rawVal.replace(/\D/g, "");
        const suggestedValue = suggestCnicFix(rawVal);
        issues.push({
          id: `cnic:${field.id}`,
          fieldId: field.id,
          fieldLabel: field.label,
          severity: "error",
          type: "invalid_cnic",
          message: suggestedValue
            ? `${field.label} ("${rawVal}") should be formatted as XXXXX-XXXXXXX-X.`
            : `${field.label} has ${digits.length} digit(s); Pakistani CNIC requires 13 digits (XXXXX-XXXXXXX-X).`,
          ...(suggestedValue
            ? {
                suggestedValue,
                suggestedLabel: `Format as ${suggestedValue}`,
              }
            : {}),
        });
      }
    }

    if (field.type === "number" && /^age$/i.test(field.id)) {
      const ageNum = Number(rawVal);
      if (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
        issues.push({
          id: `age:${field.id}`,
          fieldId: field.id,
          fieldLabel: field.label,
          severity: "warning",
          type: "inconsistent_value",
          message: `${field.label} ("${rawVal}") is outside a realistic 0–120 age range.`,
        });
      }
    }

    if (GUARDIAN_NAME_RE.test(idAndLabel)) {
      guardianNameEntry = { field, rawVal };
    } else if (APPLICANT_NAME_RE.test(field.id) || /^name$/i.test(field.id)) {
      applicantNameEntry = { field, rawVal };
    }
  }

  if (
    applicantNameEntry &&
    guardianNameEntry &&
    applicantNameEntry.rawVal.toLowerCase() ===
      guardianNameEntry.rawVal.toLowerCase()
  ) {
    issues.push({
      id: `duplicate-name:${guardianNameEntry.field.id}`,
      fieldId: guardianNameEntry.field.id,
      fieldLabel: guardianNameEntry.field.label,
      severity: "warning",
      type: "duplicate_value",
      message: `${applicantNameEntry.field.label} and ${guardianNameEntry.field.label} have the exact same value ("${applicantNameEntry.rawVal}"). Please double-check.`,
    });
  }

  if (phoneEntries.length >= 2) {
    const seenDigits = new Map();
    for (const entry of phoneEntries) {
      if (entry.digits.length < 7) continue;
      const prior = seenDigits.get(entry.digits);
      if (prior) {
        issues.push({
          id: `duplicate-phone:${entry.field.id}`,
          fieldId: entry.field.id,
          fieldLabel: entry.field.label,
          severity: "warning",
          type: "duplicate_value",
          message: `${entry.field.label} matches ${prior.field.label} (${entry.rawVal}). Use a different contact number if required.`,
        });
      } else {
        seenDigits.set(entry.digits, entry);
      }
    }
  }

  return issues;
}

/**
 * Masks sensitive personal identifiers (CNIC, Pakistani phone, email) for safe screen sharing.
 */
export function maskSensitiveValue(fieldId = "", fieldType = "", value = "") {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  const idStr = String(fieldId || "").toLowerCase();

  if (CNIC_FIELD_RE.test(idStr) || CNIC_REGEX.test(raw)) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length === 13) {
      return `${digits.slice(0, 5)}-*******-${digits.slice(12)}`;
    }
    return raw.length > 4 ? `${raw.slice(0, 2)}***${raw.slice(-2)}` : "****";
  }

  if (
    fieldType === "tel" ||
    PHONE_FIELD_RE.test(idStr) ||
    PAK_PHONE_REGEX.test(raw)
  ) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 6) {
      return `${digits.slice(0, 4)}-*****${digits.slice(-2)}`;
    }
    return "****";
  }

  if (fieldType === "email" || idStr.includes("email") || raw.includes("@")) {
    const atIdx = raw.indexOf("@");
    if (atIdx > 0) {
      const local = raw.slice(0, atIdx);
      const domain = raw.slice(atIdx);
      return `${local[0]}***${domain}`;
    }
    return "***";
  }

  return raw;
}
