import { useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { StoneStack } from "../../../components/StoneStack";
import { useText } from "../../../lib/prefs";

/** The checklist as a sideways walk. One stone lands per step. */
export function Trail() {
  const t = useText();
  const steps = [
    [t("Speak your way", "अपने तरीके से बोलें"), t("Hindi, English or both. “Dhai meter” is understood as 2.5 m.", "हिंदी, अंग्रेज़ी या दोनों। “ढाई मीटर” यानी 2.5 मी।")],
    [t("Keep the words", "शब्द संभालें"), t("Each value keeps the exact words it came from. No matching words, no value.", "हर आँकड़ा अपने असली शब्दों से जुड़ा रहता है। शब्द नहीं, तो आँकड़ा नहीं।")],
    [t("Hear it back", "वापस सुनें"), t("Cairn reads every number back. “Nahi, 14” is enough to correct it.", "Cairn हर आँकड़ा दोहराता है। सुधारने के लिए “नहीं, 14” कहना काफ़ी है।")],
    [t("Check the photo", "फ़ोटो जाँचें"), t("Blurred, dark or reused photos are sent back while the camera is still in hand.", "धुंधली, अंधेरी या दोबारा लगाई फ़ोटो तुरंत लौटाई जाती है।")],
    [t("Catch the clash", "गड़बड़ पकड़ें"), t("12 × 3 × 0.2 is 7.2. If someone says 9, Cairn points it out.", "12 × 3 × 0.2 = 7.2 होता है। कोई 9 कहे तो Cairn बता देता है।")],
    [t("Send with proof", "सबूत के साथ भेजें"), t("The reviewer opens any fact and sees the words or photo behind it.", "रिव्यूअर हर तथ्य के पीछे के शब्द या फ़ोटो देख सकता है।")],
  ];
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const still = useReducedMotion();
  const [travel, setTravel] = useState(0);
  const [landed, setLanded] = useState(1);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, -travel]);
  useMotionValueEvent(scrollYProgress, "change", (p) => setLanded(Math.max(1, Math.min(steps.length, Math.ceil(p * steps.length + 0.2)))));
  useEffect(() => {
    const measure = () => { const row = track.current; if (row) setTravel(Math.max(0, row.scrollWidth - row.clientWidth)); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const shown = still ? steps.length : landed;
  return (
    <section ref={ref} className={`relative ${still ? "" : "h-[320vh]"}`}>
      <div className={`flex flex-col justify-center gap-10 overflow-hidden py-20 ${still ? "" : "sticky top-0 min-h-svh"}`}>
        <div className="mx-auto flex w-full max-w-7xl items-end justify-between gap-6 px-5">
          <h2 className="max-w-[14ch] text-title">{t("One stone for every step.", "हर कदम पर एक पत्थर।")}</h2>
          <div aria-hidden className="w-28 shrink-0 sm:w-40"><StoneStack compact large items={steps.map(([title], i) => ({ id: title, label: title, state: i < shown ? "verified" : "open" }))} /></div>
        </div>
        <m.ol ref={track} style={still ? undefined : { x }} className={`flex gap-4 px-5 lg:px-[max(1.25rem,calc((100vw-80rem)/2+1.25rem))] ${still ? "overflow-x-auto pb-3" : ""}`}>
          {steps.map(([title, body], i) => (
            <li key={title} className={`flex min-h-64 w-[min(78vw,24rem)] shrink-0 flex-col justify-between rounded-2xl border p-6 transition-colors duration-500 ${i < shown ? "border-ok bg-surface" : "border-dashed border-line"}`}>
              <h3 className="display text-4xl">{title}</h3><p className="text-lg text-muted">{body}</p>
            </li>
          ))}
        </m.ol>
      </div>
    </section>
  );
}
