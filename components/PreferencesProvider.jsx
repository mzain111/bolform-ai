"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "bolform_theme";
const LANG_STORAGE_KEY = "bolform_ui_lang";
const PREFS_EVENT = "bolform-prefs-change";

const PreferencesContext = createContext({
  theme: "light",
  uiLang: "en",
  toggleTheme: () => {},
  toggleUiLang: () => {},
  setTheme: () => {},
  setUiLang: () => {},
});

function subscribePreferences(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(PREFS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PREFS_EVENT, callback);
  };
}

function getThemeSnapshot() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getLangSnapshot() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === "ur" ? "ur" : "en";
  } catch {
    return "en";
  }
}

export function PreferencesProvider({ children }) {
  const theme = useSyncExternalStore(
    subscribePreferences,
    getThemeSnapshot,
    () => "light"
  );
  const uiLang = useSyncExternalStore(
    subscribePreferences,
    getLangSnapshot,
    () => "en"
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  function setTheme(nextTheme) {
    const resolved = nextTheme === "dark" ? "dark" : "light";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch {}
    document.documentElement.classList.toggle("dark", resolved === "dark");
    window.dispatchEvent(new Event(PREFS_EVENT));
  }

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  function setUiLang(nextLang) {
    const resolved = nextLang === "ur" ? "ur" : "en";
    try {
      localStorage.setItem(LANG_STORAGE_KEY, resolved);
    } catch {}
    window.dispatchEvent(new Event(PREFS_EVENT));
  }

  function toggleUiLang() {
    setUiLang(uiLang === "ur" ? "en" : "ur");
  }

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        uiLang,
        toggleTheme,
        toggleUiLang,
        setTheme,
        setUiLang,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
