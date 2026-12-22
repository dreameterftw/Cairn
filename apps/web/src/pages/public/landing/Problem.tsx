import { useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import * as m from "motion/react-m";
import { useRef } from "react";
import { TrustBadge } from "../../../components/TrustBadge";
import { useText } from "../../../lib/prefs";
import type { Trust } from "../../../lib/types";

interface Item { said: string; label: string; value: string; trust: Trust; from: [number, number, number] }

function useItems(): Item[] {
  const t = useText();
  return [
    { said: t("bhai length 12 or 14?? call karo", "भाई लंबाई 12 या 14?? कॉल करो"), label: t("Length", "लंबाई"), value: t("12 or 14?", "12 या 14?"), trust: "needs_confirmation", from: [-34, 30, -9] },
    { said: t("width teen meter hai", "चौड़ाई तीन मीटर है"), label: t("Width", "चौड़ाई"), value: "3 m", trust: "verified", from: [30, -96, 6] },
    { said: t("IMG-2041.jpg (blurred)", "IMG-2041.jpg (धुंधली)"), label: t("Formwork photo", "शटरिंग की फ़ोटो"), value: t("Taken again, clear", "दोबारा ली, साफ़"), trust: "verified", from: [-18, 90, 8] },
    { said: t("crew same as yesterday", "मज़दूर कल जितने ही"), label: t("Crew", "मज़दूर"), value: t("Not recorded", "दर्ज नहीं"), trust: "unresolved", from: [38, -44, -7] },
    { said: t("pour kar dein sir?", "ढलाई कर दें सर?"), label: t("Question", "सवाल"), value: t("Sent to the site engineer", "साइट इंजीनियर को भेजा"), trust: "needs_confirmation", from: [-8, -150, 6] },
  ];
}

const Bubble = ({ text }: { text: string }) => <span className="block w-fit max-w-full rounded-2xl rounded-tl-sm bg-[#24382f] px-5 py-3 text-xl text-[#efe6d4]">{text}</span>;

function Row({ item }: { item: Item }) {
  return <span className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1"><span><span className="block text-sm text-muted">{item.label}</span><span className="text-lg font-semibold">{item.value}</span></span><TrustBadge trust={item.trust} /></span>;
}

function Card({ item, progress }: { item: Item; progress: MotionValue<number> }) {
  const [x, y, turn] = item.from;
  const go = [0.15, 0.7];
  const style = {
    x: useTransform(progress, go, [`${x}%`, "0%"]),
    y: useTransform(progress, go, [y, 0]),
    rotate: useTransform(progress, go, [turn, 0]),
  };
  const mess = useTransform(progress, [0.45, 0.62], [1, 0]);
  const tidy = useTransform(progress, [0.55, 0.72], [0, 1]);
  return (
    <m.li style={style} className="relative grid min-h-19 items-center px-4">
      <m.span aria-hidden style={{ opacity: tidy }} className="absolute inset-0 border-b border-line bg-surface" />
      <m.span style={{ opacity: mess }} className="col-start-1 row-start-1"><Bubble text={item.said} /></m.span>
      <m.span style={{ opacity: tidy }} className="relative col-start-1 row-start-1"><Row item={item} /></m.span>
    </m.li>
  );
}

/** A pile of chat messages becomes a tidy ledger as you scroll, and falls apart again on the way up. */
export function Problem() {
  const t = useText();
  const items = useItems();
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const text = (
    <div>
      <h2 className="text-title">{t("Site reports arrive as a mess.", "साइट की रिपोर्ट बिखरी हुई आती है।")}</h2>
      <p className="mt-5 max-w-prose text-lead text-muted">{t("Values go missing, numbers are misheard and photos are blurred. By the time the office notices, everyone has gone home. Cairn sorts it out on the spot, and leaves a gap where nobody gave an answer.", "माप छूट जाते हैं, आँकड़े ग़लत सुने जाते हैं और फ़ोटो धुंधली होती है। दफ़्तर को पता चलता है तब तक सब जा चुके होते हैं। Cairn इसे वहीं सुलझाता है, और जिसका जवाब न मिले उसे ख़ाली छोड़ता है।")}</p>
    </div>
  );
  if (still) return <section className="mx-auto grid max-w-7xl gap-10 px-5 py-24 lg:grid-cols-2">{text}<ul className="placard divide-y divide-line">{items.map((i) => <li key={i.label} className="px-4 py-4"><Bubble text={i.said} /><div className="mt-3"><Row item={i} /></div></li>)}</ul></section>;
  return (
    <section ref={ref} className="relative h-[230vh]">
      <div className="sticky top-0 flex min-h-svh items-center overflow-hidden py-24">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 lg:grid-cols-2">{text}<ul className="mx-auto w-full max-w-lg">{items.map((i) => <Card key={i.label} item={i} progress={scrollYProgress} />)}</ul></div>
      </div>
    </section>
  );
}
