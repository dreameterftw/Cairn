import { usePrefs, useText, type Theme } from "../lib/prefs";

const NEXT_THEME: Record<Theme, Theme> = { system: "dark", dark: "light", light: "system" };

export function PrefsControls() {
  const { lang, theme, set } = usePrefs();
  const t = useText();
  const themeName = { system: t("Auto", "ऑटो"), dark: t("Dark", "गहरा"), light: t("Light", "हल्का") }[theme];
  const button = "min-h-11 rounded-full px-3 text-sm font-semibold hover:bg-sunk";
  return (
    <div className="flex items-center gap-1">
      <button className={button} lang={lang === "en" ? "hi" : "en"} onClick={() => set({ lang: lang === "en" ? "hi" : "en" })}>
        {lang === "en" ? "हिंदी" : "English"}
      </button>
      <button className={button} onClick={() => set({ theme: NEXT_THEME[theme] })} title={t("Change theme", "थीम बदलें")}>
        {t(`${themeName} theme`, `${themeName} थीम`)}
      </button>
    </div>
  );
}
