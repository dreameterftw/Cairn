import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CountUp } from "../../components/CountUp";
import { Icon } from "../../components/Icon";
import { request } from "../../lib/api";
import type { EvalResults } from "../../lib/evaluation";
import { useText } from "../../lib/prefs";
import { STRESS } from "../../lib/stress";
import { Features, HowToUse, Questions } from "./landing/Guide";
import { Hero } from "./landing/Hero";
import { Problem } from "./landing/Problem";
import { ProofCard } from "./landing/ProofCard";
import { Trail } from "./landing/Trail";

function Exhibits() {
  const t = useText();
  return (
    <section className="mx-auto max-w-7xl px-5 py-20">
      <h2 className="max-w-[14ch] text-title">{t("Five ways to try to break it.", "इसे परखने के पाँच तरीके।")}</h2>
      <ul className="mt-10 grid gap-3 md:grid-cols-6">
        {STRESS.map((s, i) => (
          <li key={s.id} className={i < 2 ? "md:col-span-3" : "md:col-span-2"}>
            <Link to={`/demo?run=${s.id}`} className="placard group flex h-full min-h-52 flex-col justify-between p-6 no-underline transition-colors hover:border-amber">
              <span><span className="display block text-4xl">{t(s.en, s.hi)}</span><span className="mt-3 block text-muted">{t(s.enBody, s.hiBody)}</span></span>
              <span className="mt-6 flex items-center justify-between border-t border-line pt-3 font-semibold">{t("Run it live", "अभी चलाएँ")}<Icon name="arrow" className="size-5 transition-transform group-hover:translate-x-1" /></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">{t("Synthetic fixtures, real system.", "कृत्रिम डेटा, असली सिस्टम।")}</p>
    </section>
  );
}

function Boundary() {
  const t = useText();
  const refuses = [
    t("Is it safe to start?", "क्या शुरू करना सुरक्षित है?"), t("Will the structure hold?", "क्या ढाँचा टिकेगा?"),
    t("Does it pass the code?", "क्या यह नियम पर खरा है?"), t("Is this injury serious?", "क्या यह चोट गंभीर है?"), t("Can we release the payment?", "क्या भुगतान कर दें?"),
  ];
  return (
    <section className="border-y border-line bg-[#070504] py-32">
      <div className="mx-auto max-w-7xl px-5">
        <h2 className="max-w-[17ch] text-[clamp(2.75rem,8vw,8.5rem)] leading-[0.92]">{t("A cairn marks the way. It never decides if the route is safe.", "पत्थर रास्ता दिखाते हैं। रास्ता सुरक्षित है या नहीं, यह वे तय नहीं करते।")}</h2>
        <div className="mt-14 grid gap-8 lg:grid-cols-[20rem_1fr]">
          <p className="text-lead">{t("Cairn declines these and sends them to a named expert.", "Cairn इनका जवाब नहीं देता और तय विशेषज्ञ को भेजता है।")}</p>
          <ul className="flex flex-wrap content-start gap-2">{refuses.map((q) => <li key={q} className="rounded-full border border-dashed border-vermilion px-5 py-2.5 text-lg">{q}</li>)}</ul>
        </div>
        <Link to="/trust" className="mt-10 inline-flex min-h-12 items-center font-semibold underline underline-offset-4">{t("Read what Cairn will never decide", "Cairn क्या कभी तय नहीं करेगा, पढ़ें")}</Link>
      </div>
    </section>
  );
}

/** Real figures from the last evaluation run. Shown only when they can be loaded. */
function Figures() {
  const t = useText();
  const { data } = useQuery({ queryKey: ["evaluation"], queryFn: () => request<EvalResults>("/eval/results"), retry: false });
  if (!data) return null;
  const { extraction, refusal, contradictions, cases } = data.holdout;
  const figures: [number, string, string][] = [
    [Math.round((extraction.accuracy ?? 0) * 100), "%", t("of values recorded correctly", "आँकड़े सही दर्ज हुए")],
    [extraction.wrong_values, "", t(`wrong values out of ${extraction.expected}`, `${extraction.expected} में से ग़लत आँकड़े`)],
    [Math.round((refusal.recall ?? 0) * 100), "%", t("of expert questions caught", "विशेषज्ञ वाले सवाल पकड़े गए")],
    [contradictions.found, ` / ${contradictions.total}`, t("contradictions found", "असंगतियाँ पकड़ी गईं")],
  ];
  return (
    <section className="mx-auto max-w-7xl px-5 pt-28">
      <h2 className="max-w-[18ch] text-title">{t("Measured, including what went wrong.", "नतीजे मापे हुए हैं, ग़लतियों समेत।")}</h2>
      <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
        {figures.map(([value, suffix, label]) => <div key={label} className="flex flex-col-reverse justify-end border-t border-line pt-4"><dt className="mt-2 text-muted">{label}</dt><dd className="display text-[clamp(3rem,6vw,5.5rem)] tabular-nums"><CountUp to={value} suffix={suffix} /></dd></div>)}
      </dl>
      <p className="mt-6 max-w-prose text-muted">{t(`${cases} typed sentences the engine had not seen, written by a separate AI agent. Spoken Hindi has been tried with one person only.`, `${cases} लिखे हुए वाक्य जो इंजन ने पहले नहीं देखे थे, एक अलग AI एजेंट ने लिखे। बोली गई हिंदी अभी केवल एक व्यक्ति के साथ आज़माई गई है।`)} <Link to="/evaluation">{t("See every result and failure", "सभी नतीजे और ग़लतियाँ देखें")}</Link></p>
    </section>
  );
}

function Comparison() {
  const t = useText();
  const rows = [
    [t("Voice notes into a form", "आवाज़ से फ़ॉर्म भरना"), t("Yes. Procore and Sitemate both offer it", "हाँ। Procore और Sitemate दोनों में है"), t("Yes", "हाँ")],
    [t("Flags uncertain fields", "अनिश्चित जवाब दिखाना"), t("Sitemate says its AI does", "Sitemate के अनुसार उसका AI करता है"), t("Yes, with the reason shown", "हाँ, कारण के साथ")],
    [t("Each value linked to the exact words or photo", "हर आँकड़ा सही शब्दों या फ़ोटो से जुड़ा"), t("Not described on the pages we read", "हमने जो पेज पढ़े उनमें नहीं मिला"), t("Yes. No matching quote, no fact", "हाँ। शब्द न मिलें तो तथ्य नहीं")],
    [t("Dedh, dhai, saade teen", "डेढ़, ढाई, साढ़े तीन"), t("Not described on the pages we read", "हमने जो पेज पढ़े उनमें नहीं मिला"), t("Yes, with a tested parser", "हाँ, जाँचे हुए पार्सर से")],
    [t("Mature project management, integrations and support", "पूरा प्रोजेक्ट प्रबंधन, इंटीग्रेशन और सहायता"), t("Yes, and far ahead of us", "हाँ, हमसे बहुत आगे"), t("No. Cairn is a prototype", "नहीं। Cairn एक प्रोटोटाइप है")],
  ];
  const [need, them] = [t("What you need", "ज़रूरत"), t("Established field tools", "मौजूदा टूल")];
  return (
    <section className="mx-auto max-w-7xl px-5 py-28">
      <h2 className="text-title">{t("How it compares", "तुलना")}</h2>
      <ul className="mt-8 grid gap-3 md:hidden">{rows.map(([a, b, c]) => <li key={a} className="placard p-5"><p className="text-lg font-semibold">{a}</p><p className="mt-3 text-sm text-muted">{them}</p><p>{b}</p><p className="mt-3 text-sm text-muted">Cairn</p><p>{c}</p></li>)}</ul>
      <div className="table-wrap mt-8 max-md:hidden"><table>
        <thead><tr><th>{need}</th><th>{them}</th><th className="text-ink!">Cairn</th></tr></thead>
        <tbody>{rows.map(([a, b, c]) => <tr key={a}><td className="font-semibold">{a}</td><td className="text-muted">{b}</td><td>{c}</td></tr>)}</tbody>
      </table></div>
      <p className="mt-4 text-sm text-muted">{t("From public product pages seen in December 2026. We did not test these products. ", "दिसंबर 2026 में देखे गए सार्वजनिक पेजों से। हमने ये उत्पाद ख़ुद नहीं जाँचे। ")}
        <a href="https://www.procore.com/ai/agents/daily-log">Procore</a>{", "}<a href="https://sitemate.com/agents/storm/">Sitemate</a>
      </p>
    </section>
  );
}

export default function Landing() {
  return <><Hero /><Problem /><Features /><Trail /><HowToUse /><ProofCard /><Exhibits /><Boundary /><Figures /><Comparison /><Questions /></>;
}
