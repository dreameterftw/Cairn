import { Link, NavLink, Outlet, ScrollRestoration } from "react-router-dom";
import { useText } from "../lib/prefs";
import { PrefsControls } from "./PrefsControls";

export function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-xl font-bold no-underline">
      <img src="/cairn.svg" alt="" className="size-9" />
      Cairn
    </Link>
  );
}

export function PublicShell() {
  const t = useText();
  const links = [
    ["/how-it-works", t("How it works", "यह कैसे काम करता है")],
    ["/trust", t("Trust", "भरोसा")],
    ["/evaluation", t("Evaluation", "मूल्यांकन")],
    ["/demo", t("Stress lab", "स्ट्रेस लैब")],
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-dark sr-only focus:not-sr-only">{t("Skip to content", "सीधे सामग्री पर जाएँ")}</a>
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4 print:hidden">
        <Wordmark />
        <nav aria-label={t("Main", "मुख्य")} className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-xl px-3 py-2.5 no-underline hover:bg-sunk ${isActive ? "bg-sunk font-semibold" : ""}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <PrefsControls />
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="mx-auto w-full max-w-6xl px-5 py-10 text-muted print:hidden">
        <p>{t(
          "Cairn records evidence. It never decides whether work is safe, sound or approved.",
          "Cairn सबूत दर्ज करता है। काम सुरक्षित, मज़बूत या मंज़ूर है या नहीं, यह फ़ैसला वह कभी नहीं करता।",
        )}</p>
        <p className="mt-1 text-sm">{t("Built for EY Techathon 7.0, Problem Statement 2. All example data is synthetic.", "EY Techathon 7.0, समस्या 2 के लिए बनाया गया। सभी उदाहरण डेटा कृत्रिम है।")}</p>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
