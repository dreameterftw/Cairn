import { useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { TrustBadge } from "../../../components/TrustBadge";
import { useText } from "../../../lib/prefs";
import type { Trust } from "../../../lib/types";

/** Place of each pin on the painting, in percent. `phone` is for the tall crop used on small screens. */
interface Pin { id: string; wide: [number, number]; phone: [number, number]; trust: Trust; title: string; value: string; proof: string }

function usePins(): Pin[] {
  const t = useText();
  return [
    { id: "length", wide: [67, 46], phone: [47, 44], trust: "verified", title: t("Length", "लंबाई"), value: "12 m", proof: t("“lambai barah meter”, said at 0:04 and confirmed", "“लंबाई बारह मीटर”, 0:04 पर कहा और पुष्टि की") },
    { id: "crew", wide: [77, 60], phone: [64, 58], trust: "needs_confirmation", title: t("Crew", "मज़दूर"), value: t("15 or 50?", "15 या 50?"), proof: t("The two sound alike, so Cairn asks", "दोनों सुनने में एक जैसे हैं, इसलिए Cairn पूछता है") },
    { id: "depth", wide: [88, 84], phone: [18, 40], trust: "unresolved", title: t("Depth", "गहराई"), value: t("Not recorded", "दर्ज नहीं"), proof: t("Nobody said it. The gap stays visible", "किसी ने नहीं बताया। कमी दिखती रहती है") },
  ];
}

function Pins({ pins }: { pins: Pin[] }) {
  const t = useText();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {pins.map((p) => (
        <div key={p.id} className="absolute left-[var(--px)] top-[var(--py)] md:left-[var(--wx)] md:top-[var(--wy)]" style={{ "--px": `${p.phone[0]}%`, "--py": `${p.phone[1]}%`, "--wx": `${p.wide[0]}%`, "--wy": `${p.wide[1]}%` } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(p.id); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setOpen(null); }}>
          <button className="grid size-11 -translate-1/2 place-items-center" aria-expanded={open === p.id} aria-label={t(`Example fact: ${p.title}`, `उदाहरण तथ्य: ${p.title}`)} onClick={() => setOpen(open === p.id ? null : p.id)}><span className="pin-pulse size-4 rounded-full border-2 border-umber bg-amber" /></button>
          {open === p.id && (
            <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass absolute right-0 top-0 z-10 w-60 rounded-2xl p-4 shadow-soft">
              <p className="text-sm text-muted">{p.title}</p><p className="mb-2 text-2xl font-semibold">{p.value}</p><TrustBadge trust={p.trust} />
              <p className="mt-3 border-t border-line pt-2 text-sm">{p.proof}</p><p className="accession mt-1">{t("Illustrative example", "केवल उदाहरण")}</p>
            </m.div>
          )}
        </div>
      ))}
    </>
  );
}

/** The painting comes into focus on load, and drifts out of focus as you scroll away. */
export function Hero() {
  const t = useText();
  const pins = usePins();
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const soft = useTransform(scrollYProgress, [0.15, 0.8], [0, 1]);
  const lift = useTransform(scrollYProgress, [0, 1], ["0%", "-8%"]);
  return (
    <section ref={ref} className="relative -mt-18 flex min-h-[max(38rem,100svh)] items-end overflow-hidden">
      <div className="absolute inset-0">
        <m.div style={still ? undefined : { y: lift }} className="absolute bottom-[38%] right-[-22%] aspect-[800/1112] w-[max(122%,60svh)] sm:right-0 md:bottom-0 md:aspect-[1920/1468] md:w-[max(100%,131svh)]">
          <picture>
            <source media="(max-width: 767px)" srcSet="/art/hero-tall-800.webp" />
            <img src="/art/hero-1280.webp" srcSet="/art/hero-1280.webp 1280w, /art/hero-1920.webp 1920w" sizes="100vw" fetchPriority="high" alt={t("Painting: workers with ropes bring marble down a rocky quarry path", "चित्र: रस्सियों के सहारे खदान से संगमरमर उतारते मज़दूर")} className="focus-pull size-full object-cover brightness-[0.62]" />
          </picture>
          <m.picture aria-hidden style={{ opacity: still ? 0 : soft }} className="absolute inset-0"><source media="(max-width: 767px)" srcSet="/art/soft-tall.webp" /><img src="/art/soft.webp" alt="" className="size-full object-cover brightness-[0.45]" /></m.picture>
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,#0e0b09_2%,rgb(14_11_9/0.6)_30%,transparent_60%)] md:bg-[linear-gradient(75deg,#0e0b09_8%,rgb(14_11_9/0.72)_42%,transparent_72%),linear-gradient(to_top,#0e0b09,transparent_30%)]" />
          <Pins pins={pins} />
        </m.div>
      </div>
      <div className="pointer-events-none relative mx-auto w-full max-w-7xl px-5 pb-12 pt-28 sm:pb-16 [&_a]:pointer-events-auto">
        <h1 className="max-w-[11ch] text-hero leading-[0.88]">{t("Every fact, backed by proof.", "हर तथ्य, सबूत के साथ।")}</h1>
        <p className="mt-6 max-w-xl text-lead">{t("Mark the path. Prove every step.", "रास्ता दिखाओ। हर कदम का सबूत दो।")} <span className="text-muted">{t("Cairn walks a field worker through the job by voice and photo, and asks for what is missing while they are still on site.", "Cairn आवाज़ और फ़ोटो से वर्कर का काम पूरा करवाता है, और जो छूटा है उसे साइट पर ही पूछ लेता है।")}</span></p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link to="/app" className="btn btn-primary min-h-13 px-7">{t("Try the worker app", "वर्कर ऐप चलाएँ")}</Link>
          <Link to="/review" className="btn btn-quiet min-h-13 px-7">{t("Open reviewer console", "रिव्यू कंसोल खोलें")}</Link>
          <Link to="/#how-to-use" className="inline-flex min-h-12 items-center px-3 font-semibold underline underline-offset-4">{t("See how to use it", "देखें इसे कैसे इस्तेमाल करें")}</Link>
        </div>
      </div>
    </section>
  );
}
