import type { Lang } from "./prefs";
import type { Bilingual, Fact, FieldSpec, Session, Value } from "./types";

export const inLang = (text: Bilingual, lang: Lang) => text[lang];

export function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** A whole number of minutes, or "<1" so a quick job does not read as zero. */
export const minutes = (value: number | null) => (value === null ? null : value < 1 ? "<1" : Math.round(value));

export function when(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function fieldSpec(session: Session, key: string): FieldSpec | undefined {
  return session.pack.steps.flatMap((s) => s.fields).find((f) => f.key === key);
}

const UNIT_HI: Record<string, string> = { m: "मीटर", cm: "सेमी", mm: "मिमी", ft: "फुट", m3: "घन मीटर", kg: "किलो" };

/** Shows a choice or an old reading the same way the server shows the current value. */
export function showValue(value: Value, spec: FieldSpec | undefined, lang: Lang): string {
  if (typeof value === "boolean") return value ? inLang({ en: "Yes", hi: "हाँ" }, lang) : inLang({ en: "No", hi: "नहीं" }, lang);
  const option = spec?.options.find((o) => o.value === value);
  if (option) return option.label[lang];
  if (typeof value === "string") return value;
  const unit = spec?.unit ?? "";
  const name = lang === "hi" ? (UNIT_HI[unit] ?? unit) : unit === "m3" ? "m³" : unit;
  return `${Number(value.toFixed(4))} ${name}`.trim();
}

export const stoneState = (fact: Fact) =>
  fact.trust === "verified" ? "verified" : fact.trust === "needs_confirmation" || fact.options.length ? "confirm" : "open";
