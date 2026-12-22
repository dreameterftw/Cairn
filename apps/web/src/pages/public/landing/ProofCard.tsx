import { useRef, useState } from "react";
import { EvidenceThread } from "../../../components/EvidenceThread";
import { Icon } from "../../../components/Icon";
import { TrustBadge } from "../../../components/TrustBadge";
import { usePrefs, useText } from "../../../lib/prefs";
import { speak } from "../../../lib/speak";
import type { Trust } from "../../../lib/types";

interface Example { id: string; label: string; value: string; trust: Trust; quote?: string }

const SAID = { en: "length barah meter hai aur width teen meter, crew pandrah log", hi: "लंबाई बारह मीटर है और चौड़ाई तीन मीटर, मज़दूर पंद्रह" };

/** A small working example: choose a fact and see the words or photo behind it. */
export function ProofCard() {
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  const box = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState("length");
  const facts: Example[] = [
    { id: "length", label: t("Length", "लंबाई"), value: "12 m", trust: "verified", quote: t("length barah meter", "लंबाई बारह मीटर") },
    { id: "width", label: t("Width", "चौड़ाई"), value: "3 m", trust: "verified", quote: t("width teen meter", "चौड़ाई तीन मीटर") },
    { id: "crew", label: t("Crew", "मज़दूर"), value: t("15 or 50?", "15 या 50?"), trust: "needs_confirmation", quote: t("crew pandrah log", "मज़दूर पंद्रह") },
    { id: "photo", label: t("Formwork photo", "शटरिंग की फ़ोटो"), value: t("Clear", "साफ़"), trust: "verified" },
    { id: "depth", label: t("Depth", "गहराई"), value: t("Not recorded", "दर्ज नहीं"), trust: "unresolved" },
  ];
  const fact = facts.find((f) => f.id === chosen)!;
  const said = SAID[lang];
  const at = fact.quote ? said.indexOf(fact.quote) : -1;
  return (
    <section className="mx-auto max-w-7xl px-5 py-28">
      <h2 className="max-w-[16ch] text-title">{t("Ask any fact where it came from.", "किसी भी तथ्य से पूछें, वह कहाँ से आया।")}</h2>
      <div ref={box} className="placard relative mt-10 grid lg:grid-cols-[22rem_1fr]">
        <ul className="p-3 max-lg:border-b lg:border-r lg:border-line">
          {facts.map((f) => (
            <li key={f.id} data-fact={f.id}><button aria-pressed={f.id === chosen} onClick={() => setChosen(f.id)} className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left ${f.id === chosen ? "bg-sunk" : "hover:bg-sunk/50"}`}><span><span className="block text-sm text-muted">{f.label}</span><span className="text-lg font-semibold">{f.value}</span></span><TrustBadge trust={f.trust} /></button></li>
          ))}
        </ul>
        <div aria-live="polite" className="flex min-h-88 flex-col justify-center p-6 lg:pl-20">
          {fact.quote && at >= 0 && (
            <>
              <p className="text-sm text-muted">{t("What the worker said", "वर्कर ने क्या कहा")}</p>
              <p className="mt-2 text-2xl leading-relaxed">“{said.slice(0, at)}<mark data-proof>{fact.quote}</mark>{said.slice(at + fact.quote.length)}”</p>
              <button className="btn btn-quiet mt-5 self-start" onClick={() => void speak(said, "hi")}><Icon name="speaker" />{t("Hear it", "सुनें")}</button>
              <p className="accession mt-3">{t("Read by your device's own voice. Written example, not a real worker.", "आपके डिवाइस की आवाज़ में। लिखा हुआ उदाहरण, असली वर्कर नहीं।")}</p>
              {fact.trust === "needs_confirmation" && <p className="mt-4 text-lg">{t("Pandrah (15) and pachaas (50) are easy to confuse, so this waits for a tap.", "पंद्रह (15) और पचास (50) में धोखा हो सकता है, इसलिए यह पुष्टि का इंतज़ार करता है।")}</p>}
            </>
          )}
          {fact.id === "photo" && (
            <figure className="grid items-center gap-6 md:grid-cols-[1fr_14rem]">
              <img data-proof src="/art/formwork-demo.webp" loading="lazy" alt={t("Synthetic demo drawing of formwork", "शटरिंग का कृत्रिम डेमो चित्र")} className="w-full rounded-xl" />
              <figcaption><p className="font-semibold">{t("Photo quality", "फ़ोटो की गुणवत्ता")}</p><ul className="mt-2 space-y-1 text-muted"><li>{t("Blur: checked", "धुंधलापन: जाँचा")}</li><li>{t("Light: checked", "रोशनी: जाँची")}</li><li>{t("Reused elsewhere: checked", "दोबारा उपयोग: जाँचा")}</li><li>{t("Faces: checked", "चेहरे: जाँचे")}</li></ul><p className="accession mt-3">{t("Synthetic drawing", "कृत्रिम चित्र")}</p></figcaption>
            </figure>
          )}
          {fact.id === "depth" && <p data-proof className="display max-w-[18ch] text-4xl">{t("Nobody said a depth, so Cairn shows no value.", "किसी ने गहराई नहीं बताई, इसलिए Cairn कोई आँकड़ा नहीं दिखाता।")}</p>}
        </div>
        <EvidenceThread within={box} fact={chosen} />
      </div>
    </section>
  );
}
