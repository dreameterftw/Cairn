import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { usePrefs, useText } from "../lib/prefs";
import { Icon } from "./Icon";
import { scrollKey } from "../lib/scroll";
import { MotionRoot } from "./MotionRoot";
import { Wordmark } from "./Wordmark";

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;

/** Smooth scrolling on public pages only, and never for people who asked for less motion. */
function useSmoothScroll() {
  useEffect(() => {
    if (calm() || !window.matchMedia("(pointer: fine)").matches) return;
    let stop: (() => void) | undefined;
    let left = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (left) return;
      const lenis = new Lenis({ autoRaf: true, anchors: true });
      stop = () => lenis.destroy();
    });
    return () => { left = true; stop?.(); };
  }, []);
}

/** A warm lantern glow that follows a mouse. */
function Lantern() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm() || !window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: PointerEvent) => { if (ref.current) { ref.current.style.opacity = "1"; ref.current.style.transform = `translate(${e.clientX - 300}px, ${e.clientY - 300}px)`; } };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return <div ref={ref} aria-hidden className="pointer-events-none fixed left-0 top-0 z-30 size-150 opacity-0 mix-blend-soft-light transition-opacity duration-500" style={{ background: "radial-gradient(circle, rgb(224 164 58 / 0.4), transparent 65%)" }} />;
}

function useLinks() {
  const t = useText();
  return [
    ["/#how-to-use", t("How to use", "इस्तेमाल का तरीका")],
    ["/how-it-works", t("How it works", "यह कैसे काम करता है")],
    ["/trust", t("Trust", "भरोसा")],
    ["/evaluation", t("Evaluation", "मूल्यांकन")],
    ["/demo", t("Stress lab", "स्ट्रेस लैब")],
  ] as const;
}

function LanguageButton() {
  const { lang, set } = usePrefs();
  return <button className="min-h-11 rounded-full px-3 text-sm font-semibold hover:bg-sunk" lang={lang === "en" ? "hi" : "en"} onClick={() => set({ lang: lang === "en" ? "hi" : "en" })}>{lang === "en" ? "हिंदी" : "English"}</button>;
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const t = useText();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onCancel={onClose} aria-label={t("Menu", "मेन्यू")} className="m-0 h-dvh max-h-none w-screen max-w-none bg-ground p-5 text-ink">
      <div className="flex justify-between"><LanguageButton /><button className="icon-btn" onClick={onClose} aria-label={t("Close", "बंद करें")}><Icon name="close" /></button></div>
      <nav className="mt-8 grid gap-3">
        {useLinks().map(([to, label]) => <Link key={to} to={to} onClick={onClose} className="display py-1 text-5xl no-underline">{label}</Link>)}
      </nav>
      <div className="mt-10 grid gap-3"><Link className="btn btn-primary" to="/app">{t("Worker app", "वर्कर ऐप")}</Link><Link className="btn btn-quiet" to="/review">{t("Reviewer console", "रिव्यू कंसोल")}</Link></div>
    </dialog>
  );
}

function Nav() {
  const t = useText();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  return (
    <header className="sticky top-3 z-40 mx-auto w-[min(100%-1.5rem,80rem)] print:hidden">
      <div className="glass flex items-center gap-1 rounded-full py-1.5 pl-4 pr-1.5">
        <Wordmark />
        <nav aria-label={t("Main", "मुख्य")} className="ml-4 hidden gap-1 lg:flex">
          {useLinks().map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => `whitespace-nowrap rounded-full px-3 py-2.5 text-sm no-underline hover:bg-sunk ${isActive && !to.includes("#") ? "bg-sunk font-semibold" : ""}`}>{label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <LanguageButton />
          <Link to="/review" className="btn btn-quiet hidden text-sm lg:inline-flex">{t("Reviewer console", "रिव्यू कंसोल")}</Link>
          <Link to="/app" className="btn btn-primary hidden text-sm sm:inline-flex">{pathname === "/" ? t("Open the app", "ऐप खोलें") : t("Try the worker app", "वर्कर ऐप चलाएँ")}</Link>
          <button className="icon-btn lg:hidden" onClick={() => setOpen(true)} aria-label={t("Menu", "मेन्यू")}><Icon name="menu" /></button>
        </div>
      </div>
      {open && <MobileMenu onClose={() => setOpen(false)} />}
    </header>
  );
}

function Footer() {
  const t = useText();
  return (
    <footer className="mx-auto grid w-full max-w-7xl gap-8 border-t border-line px-5 py-12 text-sm text-muted md:grid-cols-3 print:hidden">
      <p>{t("Cairn records evidence. It never decides whether work is safe, sound or approved.", "Cairn सबूत दर्ज करता है। काम सुरक्षित, मज़बूत या मंज़ूर है या नहीं, यह फ़ैसला वह कभी नहीं करता।")}</p>
      <p>{t("Built for EY Techathon 7.0, Problem Statement 2. All example data is synthetic.", "EY Techathon 7.0, समस्या 2 के लिए बनाया गया। सभी उदाहरण डेटा कृत्रिम है।")}</p>
      <p>{t("Painting: ", "चित्र: ")}<a href="https://www.metmuseum.org/art/collection/search/12052">John Singer Sargent, Bringing Down Marble from the Quarries to Carrara, 1911</a>. The Metropolitan Museum of Art, CC0. {t("Fonts: Inter, Instrument Serif, IBM Plex Mono, Noto Sans Devanagari and Tiro Devanagari Hindi, all under the Open Font License.", "फ़ॉन्ट: Inter, Instrument Serif, IBM Plex Mono, Noto Sans Devanagari और Tiro Devanagari Hindi, सभी Open Font License के तहत।")}</p>
    </footer>
  );
}

/** The public gallery. Always dark, whatever theme the app uses. */
export function PublicShell() {
  const t = useText();
  useSmoothScroll();
  return (
    <MotionRoot lite>
      <div className="dark gallery grain flex min-h-dvh flex-col bg-ground text-ink">
        <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">{t("Skip to content", "सीधे सामग्री पर जाएँ")}</a>
        <Lantern />
        <Nav />
        <main id="main" className="flex-1"><Outlet /></main>
        <Footer />
      </div>
      <ScrollRestoration getKey={scrollKey} />
    </MotionRoot>
  );
}
