import type { ReactNode } from "react";
import { useText } from "../../lib/prefs";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-14"><h2 className="text-4xl">{title}</h2><div className="mt-4 max-w-prose space-y-3">{children}</div></section>;
}

export default function Trust() {
  const t = useText();
  return (
    <article className="mx-auto max-w-5xl px-5 pb-24 pt-16">
      <h1 className="text-title">{t("What Cairn will never decide", "Cairn क्या कभी तय नहीं करेगा")}</h1>
      <p className="mt-4 max-w-prose text-lead text-muted">{t("A cairn marks the way. It does not tell you the route is safe.", "पत्थरों का ढेर रास्ता दिखाता है। वह यह नहीं कहता कि रास्ता सुरक्षित है।")}</p>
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
        <p>{t("Speech recognition makes mistakes, especially with noise and mixed languages. That is why every number is read back.", "आवाज़ पहचानने में ग़लती होती है, ख़ासकर शोर और मिली-जुली भाषा में। इसीलिए हर संख्या पढ़कर सुनाई जाती है।")}</p>
        <p>{t("The audit chain shows edits made after a report was printed or exported. Someone with full control of the server could rebuild the chain, so the printed code matters.", "रिपोर्ट छपने या निकाले जाने के बाद हुआ बदलाव ऑडिट कड़ी में दिख जाता है। जिसके पास सर्वर का पूरा नियंत्रण हो, वह कड़ी दोबारा बना सकता है, इसलिए छपा हुआ कोड ज़रूरी है।")}</p>
        <p>{t("Missing photo date or location is shown as unknown. Many apps remove it, so its absence proves nothing.", "फ़ोटो में तारीख़ या जगह न हो तो उसे अज्ञात दिखाया जाता है। कई ऐप इसे हटा देते हैं, इसलिए इसके न होने से कुछ साबित नहीं होता।")}</p>
        <p>{t("Anything that sounds like a question goes to a person, so some harmless questions are forwarded too. A request worded as a plain statement can still slip past, and the evaluation page lists the misses we found. Even then, Cairn has no way to give an approval.", "जो बात सवाल जैसी लगे, वह व्यक्ति के पास जाती है, इसलिए कुछ साधारण सवाल भी आगे भेजे जाते हैं। सीधे वाक्य की तरह कही गई माँग फिर भी छूट सकती है, और मूल्यांकन पेज पर ऐसी चूकें लिखी हैं। तब भी Cairn के पास मंज़ूरी देने का कोई तरीका नहीं है।")}</p>
      </Section>
      <Section title={t("Models and training data", "मॉडल और प्रशिक्षण डेटा")}>
        <p>{t("We trained no models and used no scraped data. All examples and test sentences are synthetic and labelled that way.", "हमने कोई मॉडल नहीं बनाया और इंटरनेट से उठाया डेटा इस्तेमाल नहीं किया। सभी उदाहरण और जाँच वाक्य बनाए हुए हैं और उन पर यही लिखा है।")}</p>
        <p>{t("Cairn works without a language model. If an operator connects one, it can suggest values and add escalations. It cannot set trust, pass a rule or remove an escalation.", "Cairn बिना भाषा मॉडल के चलता है। ऑपरेटर मॉडल जोड़े तो वह आँकड़े सुझा सकता है और विशेषज्ञ को भेज सकता है। वह भरोसा तय नहीं कर सकता, नियम पास नहीं कर सकता और विशेषज्ञ को भेजा सवाल हटा नहीं सकता।")}</p>
        <p>{t("Cairn does not use the browser’s own speech recognition, because it sends audio to a cloud service. Your recording goes to this server only, unless the operator has turned on a hosted speech service. Reading questions aloud uses your device’s voices, and some of those also run in the cloud.", "Cairn ब्राउज़र की अपनी आवाज़ पहचान इस्तेमाल नहीं करता, क्योंकि वह आवाज़ क्लाउड पर भेजती है। आपकी रिकॉर्डिंग केवल इसी सर्वर पर जाती है, जब तक ऑपरेटर ने बाहरी आवाज़ सेवा चालू न की हो। सवाल आपके फ़ोन की आवाज़ में पढ़े जाते हैं, और उनमें से कुछ क्लाउड पर चलती हैं।")}</p>
      </Section>
    </article>
  );
}
