import type { Lang } from "./prefs";

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Reads text aloud and resolves when finished, or at once when speech is not available. */
export function speak(text: string, lang: Lang): Promise<void> {
  if (!canSpeak()) return Promise.resolve();
  window.speechSynthesis.cancel();
  return new Promise((resolve) => {
    const words = new SpeechSynthesisUtterance(text);
    words.lang = lang === "hi" ? "hi-IN" : "en-IN";
    words.rate = 0.95;
    words.onend = () => resolve();
    words.onerror = () => resolve();
    window.speechSynthesis.speak(words);
  });
}

export function hush() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
