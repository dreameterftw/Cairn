import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useText } from "../lib/prefs";
import { usePasscode } from "../lib/review";
import { PrefsControls } from "./PrefsControls";
import { Wordmark } from "./PublicShell";

/** Frame for the desktop tools: review queue, expert questions and Pack Studio. */
export function ConsoleShell() {
  const t = useText();
  const links = [
    ["/review", t("Records", "रिकॉर्ड")],
    ["/review/escalations", t("Expert questions", "विशेषज्ञ के सवाल")],
    ["/review/insights", t("Insights", "क्या सीखा")],
    ["/studio", t("Pack Studio", "पैक स्टूडियो")],
  ];
  return (
    <div className="mx-auto flex min-h-dvh max-w-[90rem] flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 print:hidden">
        <Wordmark />
        <nav aria-label={t("Tools", "टूल")} className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `whitespace-nowrap rounded-xl px-3 py-2.5 no-underline hover:bg-sunk ${isActive ? "bg-sunk font-semibold" : ""}`}>{label}</NavLink>
          ))}
        </nav>
        <div className="ml-auto"><PrefsControls /></div>
      </header>
      <main className="flex-1 pb-12 pt-2"><Outlet /></main>
    </div>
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
