import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "hi";
export type Theme = "system" | "light" | "dark";

interface Prefs {
  lang: Lang;
  theme: Theme;
  largeText: boolean;
  glove: boolean;
  voiceOnly: boolean;
  readAloud: boolean;
  highContrast: boolean;
  /** Quiet tones when a fact settles. Off by default. */
  sounds: boolean;
  set: (patch: Partial<Omit<Prefs, "set">>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      lang: "en",
      theme: "system",
      largeText: false,
      glove: false,
      voiceOnly: false,
      readAloud: true,
      highContrast: false,
      sounds: false,
      set: (patch) => set(patch),
    }),
    { name: "cairn-prefs" },
  ),
);

/** Returns the string for the current interface language. */
export function useText() {
  const lang = usePrefs((s) => s.lang);
  return (en: string, hi: string) => (lang === "hi" ? hi : en);
}

export function applyPrefs({ lang, theme, largeText, glove, highContrast }: Prefs) {
  const root = document.documentElement;
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  root.lang = lang;
  root.classList.toggle("dark", theme === "dark" || (theme === "system" && systemDark));
  root.classList.toggle("large-text", largeText);
  root.classList.toggle("glove", glove);
  root.classList.toggle("high-contrast", highContrast);
}

/** Keeps a number and its unit on one line. */
const glueUnits = (text: string) => text.replace(/(\d) (?=(?:m|cm|mm|ft|kg|°C|psi|m³|मीटर|मिमी|सेमी|घन|फुट)(?![a-z]))/g, "$1\u00a0");

/** Picks the right side of a bilingual message from the server. */
export function usePick() {
  const lang = usePrefs((s) => s.lang);
  return (text: { en: string; hi: string }) => glueUnits(text[lang]);
}
