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
 * Formats Pakistani mobile numbers as 03XX-XXXXXXX (handles +92 / 92 / 0092 prefixes).
 */
export function formatPakistaniPhone(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0092") && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith("92") && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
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

    if (fieldId.toLowerCase().includes("cnic")) {
      formatted[fieldId] = formatPakistaniCnic(strVal);
    } else if (field.type === "tel" || fieldId.toLowerCase().includes("phone")) {
      formatted[fieldId] = formatPakistaniPhone(strVal);
    } else if (field.type === "select" && Array.isArray(field.options) && field.options.length > 0) {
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
