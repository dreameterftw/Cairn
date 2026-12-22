import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, ScrollRestoration } from "react-router-dom";
import { useText } from "../lib/prefs";
import { usePasscode } from "../lib/review";
import { Icon, type IconName } from "./Icon";
import { scrollKey } from "../lib/scroll";
import { MotionRoot } from "./MotionRoot";
import { PrefsControls } from "./PrefsControls";
import { Toaster } from "./Toaster";
import { Wordmark } from "./Wordmark";

const CommandPalette = lazy(() => import("./CommandPalette"));

/** Frame for the desktop tools: review queue, expert questions, insights and Pack Studio. */
export function ConsoleShell() {
  const t = useText();
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const open = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); } };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);
  const links: [string, IconName, string][] = [
    ["/review", "inbox", t("Records", "रिकॉर्ड")],
    ["/review/escalations", "question", t("Expert questions", "विशेषज्ञ के सवाल")],
    ["/review/insights", "chart", t("Insights", "क्या सीखा")],
    ["/studio", "code", t("Pack Studio", "पैक स्टूडियो")],
  ];
  return (
    <MotionRoot>
      <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <aside aria-label={t("Tools", "टूल")} className="flex items-center gap-x-4 gap-y-1 border-line px-4 py-3 max-lg:flex-wrap max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:border-r lg:py-5 print:hidden">
          <Wordmark />
          <nav aria-label={t("Tools", "टूल")} className="order-3 flex w-full gap-1 overflow-x-auto lg:order-none lg:mt-6 lg:flex-col">
            {links.map(([to, icon, label]) => (
              <NavLink viewTransition key={to} to={to} end className={({ isActive }) => `flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 text-sm no-underline hover:bg-sunk ${isActive ? "bg-sunk font-semibold" : ""}`}><Icon name={icon} className="size-5" />{label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center lg:ml-0 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-2">
            <button className="hidden min-h-11 items-center justify-between rounded-xl border border-line px-3 text-sm text-muted hover:bg-sunk lg:flex" onClick={() => setPalette(true)}><span className="flex items-center gap-2"><Icon name="search" className="size-5" />{t("Jump to", "यहाँ जाएँ")}</span><kbd className="font-mono text-xs">Ctrl K</kbd></button>
            <PrefsControls />
          </div>
        </aside>
        <main className="min-w-0 px-4 pb-12 pt-6 sm:px-6 lg:px-8"><Outlet /></main>
      </div>
      {palette && <Suspense><CommandPalette onClose={() => setPalette(false)} /></Suspense>}
      <Toaster />
      <ScrollRestoration getKey={scrollKey} />
    </MotionRoot>
  );
}

export function PasscodeForm() {
  const t = useText();
  const { code, setCode } = usePasscode();
  const [value, setValue] = useState("");
  return (
    <form className="panel mx-auto mt-10 max-w-md" onSubmit={(e) => { e.preventDefault(); setCode(value); }}>
      <h1 className="text-2xl">{t("Reviewer passcode", "रिव्यूअर पासकोड")}</h1>
      <label className="mt-4 block"><span className="text-muted">{t("Ask the person who set up this server.", "जिसने सर्वर लगाया है उनसे पूछें।")}</span>
        <input className="field mt-2" type="password" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      {code && <p role="alert" className="mt-2 text-alert">{t("That passcode did not work.", "यह पासकोड सही नहीं है।")}</p>}
      <button className="btn btn-primary mt-4 w-full" disabled={!value}>{t("Open", "खोलें")}</button>
    </form>
  );
}
