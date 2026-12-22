import type { ReactNode } from "react";
import { useText } from "../../lib/prefs";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-14"><h2 className="text-3xl">{title}</h2><div className="mt-4 max-w-prose space-y-3">{children}</div></section>;
}

export default function Trust() {
  const t = useText();
  return (
    <article className="mx-auto max-w-4xl px-5 pb-20 pt-8">
      <h1 className="text-5xl">{t("What Cairn will never decide", "Cairn क्या कभी तय नहीं करेगा")}</h1>
      <p className="mt-4 max-w-prose text-xl text-muted">{t("A cairn marks the way. It does not tell you the route is safe.", "पत्थरों का ढेर रास्ता दिखाता है। वह यह नहीं कहता कि रास्ता सुरक्षित है।")}</p>
      <ul className="mt-8 grid gap-x-10 gap-y-3 text-lg sm:grid-cols-2">
        <li>{t("Whether work is safe to start or continue", "काम शुरू करना या जारी रखना सुरक्षित है या नहीं")}</li>
        <li>{t("Whether a structure or machine is sound", "ढाँचा या मशीन ठीक है या नहीं")}</li>
        <li>{t("Whether work passes a code or regulation", "काम किसी नियम या मानक पर खरा है या नहीं")}</li>
        <li>{t("Medical, legal or payment questions", "मेडिकल, क़ानूनी या भुगतान के सवाल")}</li>
      </ul>
      <p className="mt-6 max-w-prose">{t("These become a ticket for the expert named in the task pack. A record can only be marked complete, incomplete, inconsistent or needs expert review.", "ऐसे सवाल टास्क पैक में बताए विशेषज्ञ को भेजे जाते हैं। रिकॉर्ड केवल पूरा, अधूरा, असंगत या विशेषज्ञ समीक्षा ज़रूरी हो सकता है।")}</p>
      <Section title={t("Data we hold", "हम कौन सा डेटा रखते हैं")}>
        <p><strong>{t("Audio: ", "आवाज़: ")}</strong>{t("deleted right after transcription. Kept for review only if the worker turns that on.", "लिखने के तुरंत बाद मिटा दी जाती है। वर्कर चाहे तभी समीक्षा के लिए रखी जाती है।")}</p>
        <p><strong>{t("Transcripts, values and photos: ", "लिखे शब्द, आँकड़े और फ़ोटो: ")}</strong>{t("kept with the task record until the operator deletes it.", "ऑपरेटर के मिटाने तक रिकॉर्ड के साथ रहते हैं।")}</p>
        <p><strong>{t("People: ", "लोग: ")}</strong>{t("no worker names or IDs are requested. Photos are checked for faces on the server, and the worker is asked to blur or retake. This check can miss faces.", "वर्कर का नाम या ID नहीं माँगा जाता। फ़ोटो में चेहरा दिखे तो धुंधला करने या दोबारा लेने को कहा जाता है। यह जाँच कभी-कभी चूक सकती है।")}</p>
        <p><strong>{t("Location: ", "स्थान: ")}</strong>{t("only if the photo file already contains it.", "केवल तब, जब फ़ोटो फ़ाइल में पहले से हो।")}</p>
      </Section>
      <Section title={t("Limits you should know", "सीमाएँ")}>
        <p>Speech recognition makes mistakes, especially with noise and mixed languages. That is why every number is read back.</p>
        <p>The audit chain shows edits made after a report was printed or exported. Someone with full control of the server could rebuild the chain, so the printed code matters.</p>
        <p>Missing photo date or location is shown as unknown. Many apps remove it, so its absence proves nothing.</p>
        <p>Anything that sounds like a question goes to a person, so some harmless questions are forwarded too. A request worded as a plain statement can still slip past, and the evaluation page lists the misses we found. Even then, Cairn has no way to give an approval.</p>
      </Section>
      <Section title={t("Models and training data", "मॉडल और प्रशिक्षण डेटा")}>
        <p>We trained no models and used no scraped data. All examples and test sentences are synthetic and labelled that way.</p>
        <p>Cairn works without a language model. If an operator connects one, it can suggest values and add escalations. It cannot set trust, pass a rule or remove an escalation.</p>
        <p>Cairn does not use the browser’s own speech recognition, because it sends audio to a cloud service. Your recording goes to this server only, unless the operator has turned on a hosted speech service. Reading questions aloud uses your device’s voices, and some of those also run in the cloud.</p>
      </Section>
    </article>
  );
}
