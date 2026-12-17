"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Languages,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from "lucide-react";
import VoiceFeedbackSpeaker from "@/components/VoiceFeedbackSpeaker";
import { FORM_TEMPLATES } from "@/config/formTemplates";
import { buildWhatsAppShareUrl, downloadFormPdf } from "@/lib/exportUtils";
import { detectFormValidationIssues } from "@/lib/formatters";

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Phone" },
  { value: "textarea", label: "Long Text" },
  { value: "select", label: "Dropdown" },
];

function renderScaledJpeg(img, maxDim, quality) {
  const longestSide = Math.max(img.width, img.height);
  const scale = longestSide > maxDim ? maxDim / longestSide : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", quality);
}

function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let dataUrl = renderScaledJpeg(img, 1024, 0.75);
        let base64 = dataUrl.split(",")[1] || "";

        // Ensure Base64 payload stays under ~250 KB for fast serverless uploads
        if (base64.length > 330_000) {
          dataUrl = renderScaledJpeg(img, 900, 0.65);
          base64 = dataUrl.split(",")[1] || "";
        }
        if (base64.length > 330_000) {
          dataUrl = renderScaledJpeg(img, 760, 0.55);
          base64 = dataUrl.split(",")[1] || "";
        }

        URL.revokeObjectURL(objectUrl);
        resolve({
          imageBase64: base64.trim(),
          mimeType: "image/jpeg",
          previewUrl: dataUrl,
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file."));
    };

    img.src = objectUrl;
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx !== -1 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

function createEmptyValues(fields) {
  const out = {};
  for (const field of fields) {
    out[field.id] = "";
  }
  return out;
}

export default function FillWorkspace() {
  const defaultTemplate = FORM_TEMPLATES[0];

  // Form schema & source state
  const [sourceTab, setSourceTab] = useState("template"); // "template" | "scan" | "custom"
  const [activeTemplateId, setActiveTemplateId] = useState(defaultTemplate.id);
  const [sourceType, setSourceType] = useState("template");
  const [formTitle, setFormTitle] = useState(defaultTemplate.title);
  const [formTitleRomanUrdu, setFormTitleRomanUrdu] = useState(
    defaultTemplate.titleRomanUrdu
  );
  const [formTitleUrdu, setFormTitleUrdu] = useState(defaultTemplate.titleUrdu);
  const [fields, setFields] = useState(defaultTemplate.fields);
  const [values, setValues] = useState(() =>
    createEmptyValues(defaultTemplate.fields)
  );

  // Scan blank form state
  const scanFileRef = useRef(null);
  const scanCameraRef = useRef(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState("");
  const [extractingForm, setExtractingForm] = useState(false);

  // CNIC OCR & Recorded Audio attachment state
  const cnicFileRef = useRef(null);
  const [selectedCnic, setSelectedCnic] = useState(null);
  const [recordedAudio, setRecordedAudio] = useState(null);

  // Custom field builder inputs
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldLabelUrdu, setNewFieldLabelUrdu] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");
  const [newFieldRequired, setNewFieldRequired] = useState(true);
  const [newFieldOptions, setNewFieldOptions] = useState("");

  // Dual Voice Input state
  const [transcript, setTranscript] = useState("");
  const [dictationLang, setDictationLang] = useState("ur-PK");
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef(null);

  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const mediaStreamRef = useRef(null);

  // AI Autofill state
  const [isFillingAI, setIsFillingAI] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [lastUpdatedKeys, setLastUpdatedKeys] = useState([]);
  const [fieldConfidence, setFieldConfidence] = useState({});
  const [detectedLanguage, setDetectedLanguage] = useState(null);
  const [error, setError] = useState("");

  // Save Submission state
  const [saving, setSaving] = useState(false);
  const [savedFormId, setSavedFormId] = useState(null);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!isRecordingAudio) return;
    const timer = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecordingAudio]);

  const missingRequiredFields = fields.filter(
    (f) => f.required && !String(values?.[f.id] || "").trim()
  );
  const requiredFields = fields.filter((f) => f.required);
  const filledRequiredCount =
    requiredFields.length - missingRequiredFields.length;
  const validationIssues = detectFormValidationIssues(fields, values);
  const smartErrorCount = validationIssues.filter(
    (issue) => issue.type !== "missing_required"
  ).length;

  function markFieldManualVerified(fieldId) {
    setFieldConfidence((prev) => ({
      ...prev,
      [fieldId]: {
        score: 100,
        tier: "high",
        uncertain: false,
        reason: "Manually verified",
        source: "manual",
      },
    }));
  }

  function handleFieldValueChange(fieldId, nextValue) {
    setValues((prev) => ({ ...prev, [fieldId]: nextValue }));
    if (String(nextValue ?? "").trim()) {
      markFieldManualVerified(fieldId);
    } else {
      setFieldConfidence((prev) => {
        if (!prev[fieldId]) return prev;
        const copy = { ...prev };
        delete copy[fieldId];
        return copy;
      });
    }
  }

  function applyValidationFix(issue) {
    if (!issue?.suggestedValue) return;
    setValues((prev) => ({ ...prev, [issue.fieldId]: issue.suggestedValue }));
    markFieldManualVerified(issue.fieldId);
  }

  function focusFormField(fieldId) {
    const el = document.getElementById(`field-${fieldId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus();
    }
  }

  function selectTemplate(template) {
    setActiveTemplateId(template.id);
    setSourceType("template");
    setFormTitle(template.title);
    setFormTitleRomanUrdu(template.titleRomanUrdu || "");
    setFormTitleUrdu(template.titleUrdu || "");
    setFields(template.fields);
    setValues(createEmptyValues(template.fields));
    setConfirmationMessage("");
    setLastUpdatedKeys([]);
    setFieldConfidence({});
    setDetectedLanguage(null);
    setSavedFormId(null);
    setSaveMessage("");
    setError("");
  }

  async function handleScanFormFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (JPEG, PNG, or WebP).");
      return;
    }

    setError("");
    setExtractingForm(true);
    setSavedFormId(null);
    setSaveMessage("");

    try {
      const compressed = await compressPhoto(file);
      setScanPreviewUrl(compressed.previewUrl);

      const response = await fetch("/api/ai/extract-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.imageBase64,
          mimeType: compressed.mimeType,
        }),
      });
      const rawText = await response.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        const detailedError =
          data?.error ||
          data?.message ||
          (rawText && !rawText.trim().startsWith("<")
            ? rawText.trim()
            : `Form extraction failed (HTTP ${response.status}).`);
        setError(detailedError);
        return;
      }

      setSourceType("scanned");
      setActiveTemplateId("scanned");
      setFormTitle(data.title || "Scanned Paper Form");
      setFormTitleRomanUrdu("");
      setFormTitleUrdu(data.titleUrdu || "");
      setFields(data.fields || []);
      setValues(createEmptyValues(data.fields || []));
      setLastUpdatedKeys([]);
      setFieldConfidence({});
      setDetectedLanguage(null);
      setConfirmationMessage(
        `Aap ke paper form se ${data.fields?.length || 0} fields nikal li gayi hain. Ab bol kar ya CNIC scan kar ke form bharain. Kya yeh maloomat theek hain?`
      );
    } catch (err) {
      setError(err?.message || "Failed to scan blank form.");
    } finally {
      setExtractingForm(false);
    }
  }

  function handleAddCustomField(event) {
    event.preventDefault();
    const label = newFieldLabel.trim();
    if (!label) return;

    const baseId = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    let id = baseId || `custom_${fields.length + 1}`;
    const existingIds = new Set(fields.map((f) => f.id));
    if (existingIds.has(id)) {
      id = `${id}_${Date.now().toString().slice(-4)}`;
    }

    const options =
      newFieldType === "select"
        ? newFieldOptions
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean)
        : [];

    const nextField = {
      id,
      label,
      labelRomanUrdu: newFieldLabelUrdu.trim(),
      labelUrdu: "",
      placeholder: "",
      type: newFieldType === "select" && options.length === 0 ? "text" : newFieldType,
      required: newFieldRequired,
      options,
    };

    setSourceType("custom");
    setActiveTemplateId("custom");
    setFields((prev) => [...prev, nextField]);
    setValues((prev) => ({ ...prev, [id]: "" }));
    setNewFieldLabel("");
    setNewFieldLabelUrdu("");
    setNewFieldOptions("");
  }

  function handleRemoveField(fieldId) {
    if (fields.length <= 1) {
      setError("A form must have at least one field.");
      return;
    }
    setFields((prev) => prev.filter((f) => f.id !== fieldId));
    setValues((prev) => {
      const copy = { ...prev };
      delete copy[fieldId];
      return copy;
    });
    setFieldConfidence((prev) => {
      if (!prev[fieldId]) return prev;
      const copy = { ...prev };
      delete copy[fieldId];
      return copy;
    });
  }

  async function submitToAutofill({
    textTranscript = transcript,
    imageBase64 = selectedCnic?.imageBase64 || "",
    mimeType = selectedCnic?.mimeType || "image/jpeg",
    audioBase64 = recordedAudio?.audioBase64 || "",
    audioMimeType = recordedAudio?.audioMimeType || "audio/webm",
  } = {}) {
    if (!fields.length) return;
    setError("");
    setIsFillingAI(true);
    setSavedFormId(null);
    setSaveMessage("");

    try {
      const response = await fetch("/api/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: textTranscript || "",
          audioBase64: audioBase64 || "",
          audioMimeType: audioMimeType || "audio/webm",
          imageBase64: imageBase64 || "",
          mimeType: mimeType || "image/jpeg",
          formSchema: fields,
          currentFormData: values,
        }),
      });

      const rawText = await response.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        const detailedError =
          data?.error ||
          data?.message ||
          (rawText && !rawText.trim().startsWith("<")
            ? rawText.trim()
            : `Autofill failed with HTTP ${response.status}.`);
        setError(detailedError);
        return;
      }

      if (data.updatedFields && typeof data.updatedFields === "object") {
        setValues((prev) => ({ ...prev, ...data.updatedFields }));
        setLastUpdatedKeys(Object.keys(data.updatedFields));
      }
      if (data.fieldConfidence && typeof data.fieldConfidence === "object") {
        setFieldConfidence((prev) => ({ ...prev, ...data.fieldConfidence }));
      }
      if (data.detectedLanguage && typeof data.detectedLanguage === "object") {
        setDetectedLanguage(data.detectedLanguage);
      }
      setConfirmationMessage(data.confirmationMessage || "");
      setSelectedCnic(null);
      setRecordedAudio(null);
    } catch (err) {
      setError(
        err?.message || "Network error while contacting BolForm AI."
      );
    } finally {
      setIsFillingAI(false);
    }
  }

  async function handleCnicUpload(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image of a Pakistani CNIC.");
      return;
    }

    setError("");
    try {
      const compressed = await compressPhoto(file);
      const attachment = {
        imageBase64: compressed.imageBase64,
        mimeType: compressed.mimeType,
        previewUrl: compressed.previewUrl,
        fileName: file.name || "CNIC photo",
      };
      setSelectedCnic(attachment);
      await submitToAutofill({
        textTranscript: transcript,
        imageBase64: attachment.imageBase64,
        mimeType: attachment.mimeType,
      });
    } catch (err) {
      setError(err?.message || "Could not process CNIC image.");
    } finally {
      if (cnicFileRef.current) cnicFileRef.current.value = "";
    }
  }

  async function startOrStopAudioRecording() {
    setError("");

    if (isRecordingAudio) {
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
      setIsRecordingAudio(false);
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Audio recording is unavailable in this browser. Use Live Dictation or the text transcript box below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported?.(type)) ||
        "";

      const recorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 24000 }
        : { audioBitsPerSecond: 24000 };

      let recorder;
      try {
        recorder = new MediaRecorder(stream, recorderOptions);
      } catch {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setIsRecordingAudio(false);

        const actualType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: actualType });
        if (blob.size < 400) {
          setError("Recording was too short. Please speak for at least 1 second.");
          return;
        }

        try {
          const base64Audio = await blobToBase64(blob);
          const cleanAudioMime = actualType.split(";")[0];
          setRecordedAudio({
            audioBase64: base64Audio,
            audioMimeType: cleanAudioMime,
          });
          await submitToAutofill({
            textTranscript: transcript,
            audioBase64: base64Audio,
            audioMimeType: cleanAudioMime,
          });
        } catch (err) {
          setError(err?.message || "Failed to process audio clip.");
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      setIsRecordingAudio(true);
      recorder.start();
    } catch {
      setError(
        "Microphone permission denied. Allow mic access or type in the transcript box below."
      );
      setIsRecordingAudio(false);
    }
  }

  function toggleLiveDictation() {
    setError("");

    if (isDictating) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsDictating(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setError(
        "Live browser dictation is unavailable in this browser. Use Record Voice (Gemini Audio) or type below."
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = dictationLang;
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalBuffer = transcript ? `${transcript.trim()} ` : "";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalBuffer += `${piece} `;
        } else {
          interim += piece;
        }
      }
      setTranscript(`${finalBuffer}${interim}`.trim());
    };

    recognition.onerror = (event) => {
      if (event?.error !== "aborted") {
        setError(`Speech recognition error: ${event?.error || "unavailable"}`);
      }
      setIsDictating(false);
    };

    recognition.onend = () => {
      setIsDictating(false);
    };

    recognitionRef.current = recognition;
    setIsDictating(true);
    recognition.start();
  }

  async function handleSaveSubmission(status = "completed") {
    setError("");
    setSaveMessage("");
    setSaving(true);

    const confidenceEntries = Object.values(fieldConfidence || {});
    const averageConfidence =
      confidenceEntries.length > 0
        ? Math.round(
            confidenceEntries.reduce((sum, item) => sum + (item.score || 0), 0) /
              confidenceEntries.length
          )
        : null;
    const aiMetadata =
      detectedLanguage || confidenceEntries.length > 0
        ? {
            detectedLanguage: detectedLanguage || null,
            averageConfidence,
            fieldConfidence,
          }
        : null;

    try {
      const response = await fetch("/api/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim() || "Untitled Form",
          titleUrdu: formTitleUrdu.trim(),
          templateId: activeTemplateId,
          sourceType,
          fields,
          values,
          status,
          aiMetadata,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Failed to save form submission.");
        return;
      }

      setSavedFormId(data.form?._id || null);
      setSaveMessage(
        status === "draft"
          ? "Saved as draft in your history."
          : "Form submission saved to MongoDB!"
      );
    } catch {
      setError("Network error while saving submission.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Multi-Form Template Switcher & 3 Form Sources */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: "template",
                label: "Pakistani Form Templates (5)",
                icon: FileSpreadsheet,
              },
              { id: "scan", label: "Scan Blank Form", icon: Camera },
              {
                id: "custom",
                label: "Custom Form Builder",
                icon: SlidersHorizontal,
              },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSourceTab(id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  sourceTab === id
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {sourceTab === "template" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {FORM_TEMPLATES.map((tpl) => {
              const selected =
                sourceType === "template" && activeTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    selected
                      ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                      : "border-slate-200 bg-white hover:border-indigo-300"
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                    {tpl.category}
                  </span>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">
                    {tpl.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-indigo-800">
                    {tpl.titleRomanUrdu}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {tpl.fields.length} fields
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {sourceTab === "scan" && (
          <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 sm:flex-row">
            <div className="flex items-center gap-4">
              {scanPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scanPreviewUrl}
                  alt="Scanned blank form preview"
                  className="h-20 w-20 rounded-xl border border-slate-200 object-cover bg-white"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
                  <Camera className="h-6 w-6" />
                </div>
              )}
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Convert Any Paper Form Photo into a Digital Form
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Upload a photo of a clinic slip, admission sheet, or paper
                  application — Gemini Vision detects all labels &amp; field types.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={extractingForm}
                onClick={() => scanFileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {extractingForm ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UploadCloud className="h-4 w-4" />
                )}
                <span>
                  {extractingForm ? "Extracting Fields..." : "Upload Blank Form"}
                </span>
              </button>
              <button
                type="button"
                disabled={extractingForm}
                onClick={() => scanCameraRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                <span>Camera</span>
              </button>
            </div>

            <input
              ref={scanFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleScanFormFile(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={scanCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleScanFormFile(e.target.files?.[0])}
              className="hidden"
            />
          </div>
        )}

        {sourceTab === "custom" && (
          <form
            onSubmit={handleAddCustomField}
            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Form Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => {
                    setSourceType("custom");
                    setFormTitle(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Roman Urdu Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={formTitleRomanUrdu}
                  onChange={(e) => {
                    setSourceType("custom");
                    setFormTitleRomanUrdu(e.target.value);
                  }}
                  placeholder="e.g., Haspatal Form"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  New Field Label *
                </label>
                <input
                  type="text"
                  required
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="e.g., Father Name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Roman Urdu Label
                </label>
                <input
                  type="text"
                  value={newFieldLabelUrdu}
                  onChange={(e) => setNewFieldLabelUrdu(e.target.value)}
                  placeholder="Walid ka Naam"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Type
                </label>
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3 flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={newFieldRequired}
                    onChange={(e) => setNewFieldRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Required
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Field</span>
                </button>
              </div>
            </div>

            {newFieldType === "select" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Dropdown Options (comma-separated)
                </label>
                <input
                  type="text"
                  value={newFieldOptions}
                  onChange={(e) => setNewFieldOptions(e.target.value)}
                  placeholder="Option A, Option B, Option C"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}
          </form>
        )}
      </section>

      {/* Multilingual Voice, Correction & CNIC OCR Bar */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-white via-indigo-50/35 to-white p-5 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Multilingual Voice, Correction &amp; CNIC OCR Assistant
            </h2>
            <p className="text-xs text-slate-600">
              Speak in English, Urdu, Roman Urdu, Punjabi, or Saraiki — or upload
              a CNIC photo. Correct any field anytime without losing prior entries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* CNIC Photo OCR */}
            <button
              type="button"
              disabled={isFillingAI || isRecordingAudio}
              onClick={() => cnicFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4 text-emerald-700" />
              <span>Scan CNIC (OCR)</span>
            </button>
            <input
              ref={cnicFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleCnicUpload(e.target.files?.[0])}
              className="hidden"
            />

            {/* Record Voice Audio for Gemini */}
            <button
              type="button"
              disabled={isFillingAI || isDictating}
              onClick={startOrStopAudioRecording}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs transition-colors ${
                isRecordingAudio
                  ? "bg-red-600 text-white animate-pulse hover:bg-red-700"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60"
              }`}
            >
              {isRecordingAudio ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop &amp; Fill ({recordingSeconds}s)</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span>Record Voice</span>
                </>
              )}
            </button>

            {/* Live SpeechRecognition Dictation + Language Toggle */}
            <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-1">
              <select
                aria-label="Dictation language"
                disabled={isDictating}
                value={dictationLang}
                onChange={(e) => setDictationLang(e.target.value)}
                className="rounded-lg bg-transparent px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ur-PK">اردو (ur-PK)</option>
                <option value="en-US">English (en-US)</option>
              </select>
              <button
                type="button"
                disabled={isFillingAI || isRecordingAudio}
                onClick={toggleLiveDictation}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isDictating
                    ? "bg-red-600 text-white"
                    : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                }`}
              >
                {isDictating ? (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Dictate</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Text Transcript / Correction Box */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <textarea
            rows={2}
            value={transcript}
            disabled={isFillingAI}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder='Try: "Mera naam Ali hai, father ka naam Muhammad Aslam, CNIC 3520212345671, phone 03001234567" or "Naam ghalat hai, Zain likho"'
            className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
          />
          <button
            type="button"
            disabled={
              isFillingAI ||
              isRecordingAudio ||
              (!transcript.trim() && !recordedAudio && !selectedCnic)
            }
            onClick={() => submitToAutofill()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {isFillingAI ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-indigo-300" />
                <span>Auto-Fill / Correct</span>
              </>
            )}
          </button>
        </div>

        {(selectedCnic || recordedAudio) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            {selectedCnic && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-900">
                <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                <span>CNIC attached: {selectedCnic.fileName}</span>
                <button
                  type="button"
                  onClick={() => setSelectedCnic(null)}
                  aria-label="Remove attached CNIC"
                  className="rounded-full p-0.5 hover:bg-emerald-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {recordedAudio && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-medium text-indigo-900">
                <Mic className="h-3.5 w-3.5 text-indigo-700" />
                <span>Voice clip attached ({recordedAudio.audioMimeType})</span>
                <button
                  type="button"
                  onClick={() => setRecordedAudio(null)}
                  aria-label="Remove attached voice recording"
                  className="rounded-full p-0.5 hover:bg-indigo-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Confirmation, Detected Language & Missing-Field Assistant */}
        {(confirmationMessage || detectedLanguage || missingRequiredFields.length > 0) && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {detectedLanguage?.label && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
                    <Languages className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Detected: {detectedLanguage.label}</span>
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  Required: {filledRequiredCount} / {requiredFields.length}
                </span>
                {lastUpdatedKeys.length > 0 && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    Updated {lastUpdatedKeys.length} field(s)
                  </span>
                )}
              </div>

              <VoiceFeedbackSpeaker
                title={formTitle}
                fields={fields}
                values={values}
                feedbackEnglish={confirmationMessage}
                feedbackUrdu={
                  detectedLanguage?.primary && detectedLanguage.primary !== "en"
                    ? confirmationMessage
                    : ""
                }
                detectedLanguage={detectedLanguage}
              />
            </div>

            {confirmationMessage && (
              <p className="mt-2.5 rounded-lg bg-indigo-50/70 px-3 py-2 text-sm font-medium text-indigo-950">
                {confirmationMessage}
              </p>
            )}

            {missingRequiredFields.length > 0 && (
              <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-amber-950">
                  <span className="font-bold">Missing required fields: </span>
                  {missingRequiredFields.map((f) => f.label).join(", ")}
                </div>
                <button
                  type="button"
                  onClick={startOrStopAudioRecording}
                  disabled={isFillingAI}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 sm:self-center"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>
                    {isRecordingAudio
                      ? `Stop (${recordingSeconds}s)`
                      : "Tap Mic for Missing Fields"}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive Form Fields */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{formTitle}</h2>
            {(formTitleRomanUrdu || formTitleUrdu) && (
              <p className="mt-0.5 text-xs font-medium text-indigo-800">
                {formTitleRomanUrdu}
                {formTitleRomanUrdu && formTitleUrdu ? " • " : ""}
                {formTitleUrdu && (
                  <span dir="rtl" lang="ur">
                    {formTitleUrdu}
                  </span>
                )}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setValues(createEmptyValues(fields));
              setConfirmationMessage("");
              setLastUpdatedKeys([]);
              setFieldConfidence({});
              setDetectedLanguage(null);
              setSavedFormId(null);
              setSaveMessage("");
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear Values</span>
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map((field) => {
            const val = values[field.id] ?? "";
            const isMissingRequired = field.required && !String(val).trim();
            const wasJustUpdated = lastUpdatedKeys.includes(field.id);
            const conf = fieldConfidence?.[field.id];
            const isUncertain = Boolean(
              conf && (conf.uncertain || conf.tier === "low" || conf.score < 60)
            );
            const needsConfirm = Boolean(
              conf && conf.source !== "manual" && conf.score < 85
            );

            let badgeText = "";
            let badgeClasses = "";
            if (conf) {
              if (conf.source === "manual") {
                badgeText = "100% Manual Verified";
                badgeClasses =
                  "border-emerald-200 bg-emerald-50 text-emerald-800";
              } else if (conf.score >= 85) {
                badgeText = `${conf.score}% Verified`;
                badgeClasses =
                  "border-emerald-200 bg-emerald-50 text-emerald-800";
              } else if (conf.score >= 60) {
                badgeText = `${conf.score}% Check`;
                badgeClasses = "border-amber-300 bg-amber-50 text-amber-900";
              } else {
                badgeText = `${conf.score}% Uncertain`;
                badgeClasses = "border-rose-300 bg-rose-50 text-rose-800";
              }
            }

            return (
              <div
                key={field.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  field.type === "textarea" ? "sm:col-span-2" : ""
                } ${
                  isUncertain
                    ? "border-rose-300 bg-rose-50/40 ring-2 ring-rose-200/80"
                    : wasJustUpdated
                      ? "border-emerald-400 bg-emerald-50/40"
                      : isMissingRequired
                        ? "border-amber-300 bg-amber-50/40"
                        : "border-slate-200 bg-slate-50/40"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-start justify-between gap-2">
                  <label
                    htmlFor={`field-${field.id}`}
                    className="block text-xs font-bold text-slate-800"
                  >
                    <span>{field.label}</span>
                    {field.required && (
                      <span className="ml-1 text-red-600">*</span>
                    )}
                    {field.labelRomanUrdu && (
                      <span className="ml-1.5 font-medium text-indigo-700">
                        ({field.labelRomanUrdu})
                      </span>
                    )}
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {conf && (
                      <span
                        title={conf.reason || ""}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClasses}`}
                      >
                        {conf.source === "manual" || conf.score >= 85 ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        <span>{badgeText}</span>
                      </span>
                    )}

                    {needsConfirm && (
                      <button
                        type="button"
                        onClick={() => markFieldManualVerified(field.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                      >
                        <Check className="h-3 w-3" />
                        <span>Confirm</span>
                      </button>
                    )}

                    {sourceTab === "custom" && (
                      <button
                        type="button"
                        onClick={() => handleRemoveField(field.id)}
                        aria-label={`Remove ${field.label}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {field.type === "textarea" ? (
                  <textarea
                    id={`field-${field.id}`}
                    rows={3}
                    value={val}
                    placeholder={field.placeholder || ""}
                    onChange={(e) =>
                      handleFieldValueChange(field.id, e.target.value)
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none ${
                      isUncertain ? "border-rose-300" : "border-slate-300"
                    }`}
                  />
                ) : field.type === "select" ? (
                  <select
                    id={`field-${field.id}`}
                    value={val}
                    onChange={(e) =>
                      handleFieldValueChange(field.id, e.target.value)
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none ${
                      isUncertain ? "border-rose-300" : "border-slate-300"
                    }`}
                  >
                    <option value="">
                      {field.placeholder || "Select an option..."}
                    </option>
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`field-${field.id}`}
                    type={field.type || "text"}
                    value={val}
                    placeholder={field.placeholder || ""}
                    onChange={(e) =>
                      handleFieldValueChange(field.id, e.target.value)
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none ${
                      isUncertain ? "border-rose-300" : "border-slate-300"
                    }`}
                  />
                )}

                {isUncertain && conf?.reason && (
                  <p className="mt-1.5 text-[11px] font-medium text-rose-700">
                    {conf.reason} — edit above or tap Confirm if correct.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Smart Error & Consistency Detection Banner */}
        {validationIssues.length > 0 && (
          <div
            role="status"
            className={`mt-6 rounded-xl border p-4 ${
              smartErrorCount > 0
                ? "border-rose-200 bg-rose-50/70"
                : "border-amber-200 bg-amber-50/70"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={`h-4 w-4 ${
                    smartErrorCount > 0 ? "text-rose-600" : "text-amber-700"
                  }`}
                />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Smart Error &amp; Consistency Check ({validationIssues.length}{" "}
                  {validationIssues.length === 1 ? "item" : "items"})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-600">
                Non-blocking — you can still save as Draft or fix below
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {validationIssues.map((issue) => (
                <li
                  key={issue.id}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full ${
                        issue.severity === "error"
                          ? "bg-rose-500"
                          : "bg-amber-500"
                      }`}
                    />
                    <span className="font-medium text-slate-800">
                      {issue.message}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {issue.suggestedValue && (
                      <button
                        type="button"
                        onClick={() => applyValidationFix(issue)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                      >
                        <Wand2 className="h-3 w-3" />
                        <span>
                          {issue.suggestedLabel || "Apply Suggested Fix"}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => focusFormField(issue.fieldId)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Jump to field
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Save Actions */}
        <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500">
            {missingRequiredFields.length > 0
              ? `${missingRequiredFields.length} required field(s) still empty — you can save as Draft or finish by voice.`
              : "All required fields are filled and ready to submit."}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                downloadFormPdf({
                  title: formTitle,
                  subtitle: formTitleRomanUrdu,
                  fields,
                  values,
                  status:
                    missingRequiredFields.length === 0 ? "completed" : "draft",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-indigo-600" />
              <span>Download PDF</span>
            </button>
            <a
              href={buildWhatsAppShareUrl({
                title: formTitle,
                fields,
                values,
              })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveSubmission("draft")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                handleSaveSubmission(
                  missingRequiredFields.length === 0 ? "completed" : "draft"
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Submission</span>
            </button>
          </div>
        </div>

        {saveMessage && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>{saveMessage}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {savedFormId && (
                <Link
                  href={`/forms/${savedFormId}/print`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </Link>
              )}
              <Link
                href="/history"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <span>Open Saved Forms</span>
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
