"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";

function pickVoice(voices, preferredLangPrefix) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const lower = preferredLangPrefix.toLowerCase();
  const exact = voices.find((v) => v.lang?.toLowerCase() === lower);
  if (exact) return exact;
  const base = lower.split("-")[0];
  return voices.find((v) => v.lang?.toLowerCase().startsWith(base)) || null;
}

export default function VoiceFeedbackSpeaker({
  title = "Form",
  fields = [],
  values = {},
  feedbackEnglish = "",
  feedbackUrdu = "",
  detectedLanguage = null,
}) {
  const [activeLang, setActiveLang] = useState(null);
  const [voices, setVoices] = useState([]);
  const [supported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window
  );

  const { uiLang } = usePreferences();
  const preferredLang =
    detectedLanguage?.primary && detectedLanguage.primary !== "en"
      ? "ur"
      : !detectedLanguage?.primary && uiLang === "ur"
        ? "ur"
        : "en";

  useEffect(() => {
    if (!supported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (Array.isArray(list) && list.length > 0) {
        setVoices(list);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  function buildScript(lang) {
    const missing = fields.filter(
      (f) => f.required && !String(values?.[f.id] || "").trim()
    );
    const filled = fields.filter((f) => String(values?.[f.id] || "").trim());

    if (lang === "ur") {
      const parts = [];
      if (feedbackUrdu) {
        parts.push(feedbackUrdu);
      } else if (feedbackEnglish && /[\u0600-\u06FF]/.test(feedbackEnglish)) {
        parts.push(feedbackEnglish);
      }
      if (missing.length > 0) {
        parts.push(
          `باقی ضروری خانے یہ ہیں: ${missing
            .map((f) => f.labelUrdu || f.label)
            .join("، ")}۔`
        );
      } else if (filled.length > 0) {
        parts.push(
          `${title} کے پُر کیے گئے خانے: ${filled
            .slice(0, 6)
            .map((f) => `${f.labelUrdu || f.label}: ${values[f.id]}`)
            .join("۔ ")}۔`
        );
      } else {
        parts.push("ابھی کوئی خانہ پُر نہیں کیا گیا۔ براہ کرم مائیک دبا کر بولیں۔");
      }
      return parts.join(" ");
    }

    const parts = [];
    if (feedbackEnglish) parts.push(feedbackEnglish);
    if (missing.length > 0) {
      parts.push(
        `Missing required fields: ${missing.map((f) => f.label).join(", ")}.`
      );
    } else if (filled.length > 0) {
      parts.push(
        `Filled values for ${title}: ${filled
          .slice(0, 6)
          .map((f) => `${f.label} is ${values[f.id]}`)
          .join(". ")}.`
      );
    } else {
      parts.push("No fields are filled yet. Tap the microphone to start speaking.");
    }
    return parts.join(" ");
  }

  function handleSpeak(lang) {
    if (!supported) return;

    if (activeLang === lang) {
      window.speechSynthesis.cancel();
      setActiveLang(null);
      return;
    }

    window.speechSynthesis.cancel();

    const text = buildScript(lang);
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = lang === "ur" ? "ur-PK" : "en-US";
    utterance.lang = targetLang;
    utterance.rate = lang === "ur" ? 0.95 : 1;

    const voice = pickVoice(voices, targetLang);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onend = () => setActiveLang(null);
    utterance.onerror = () => setActiveLang(null);

    setActiveLang(lang);
    window.speechSynthesis.speak(utterance);
  }

  if (!supported) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {detectedLanguage?.primary && (
        <button
          type="button"
          onClick={() => handleSpeak(preferredLang)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeLang === preferredLang
              ? "bg-indigo-700 text-white"
              : "bg-indigo-600 text-white hover:bg-indigo-700"
          }`}
        >
          {activeLang === preferredLang ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop Auto ({preferredLang === "ur" ? "ur-PK" : "en-US"})</span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" />
              <span>Speak ({preferredLang === "ur" ? "ur-PK" : "en-US"})</span>
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => handleSpeak("en")}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
          activeLang === "en"
            ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
            : preferredLang === "en" && detectedLanguage?.primary
              ? "border border-indigo-300 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        }`}
      >
        {activeLang === "en" ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop English</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Read Aloud (EN)</span>
          </>
        )}
      </button>

      <button
        type="button"
        dir="rtl"
        lang="ur"
        onClick={() => handleSpeak("ur")}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
          activeLang === "ur"
            ? "bg-indigo-700 text-white"
            : "border border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
        }`}
      >
        {activeLang === "ur" ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>روکیں</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-indigo-700" />
            <span>اردو میں سنیں</span>
          </>
        )}
      </button>
    </div>
  );
}
