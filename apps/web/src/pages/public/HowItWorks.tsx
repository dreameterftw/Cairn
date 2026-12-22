import { useText } from "../../lib/prefs";

type T = ReturnType<typeof useText>;

const flow = (t: T) => [
  [t("Task pack", "टास्क पैक"), t("A YAML file supplies the checklist, fields, rules and limits. The engine contains no task knowledge.", "एक YAML फ़ाइल में चेकलिस्ट, जानकारी, नियम और सीमाएँ होती हैं। इंजन में किसी काम की जानकारी नहीं होती।")],
  [t("Capture", "रिकॉर्ड करना"), t("Speech becomes a timestamped transcript. Photos are checked for blur, exposure, size and reuse.", "आवाज़ समय के साथ लिखी जाती है। फ़ोटो में धुंधलापन, रोशनी, आकार और दोबारा इस्तेमाल जाँचा जाता है।")],
  [t("Extract", "आँकड़े निकालना"), t("Rules find values and keep the exact words used. An optional language model can give a second reading.", "नियम आँकड़े ढूँढते हैं और कहे गए शब्द ज्यों के त्यों रखते हैं। चाहें तो भाषा मॉडल दूसरी राय दे सकता है।")],
  [t("Check", "मिलान"), t("If the quoted words are not in the transcript, the value is thrown away and Cairn asks again.", "अगर वे शब्द लिखी बात में नहीं हैं, तो आँकड़ा हटा दिया जाता है और Cairn फिर पूछता है।")],
  [t("Validate", "नियमों से जाँच"), t("Required fields, ranges, formulas and contradictions are checked by plain code, never by a model.", "ज़रूरी जानकारी, सीमाएँ, सूत्र और असंगतियाँ सीधा कोड जाँचता है, कोई मॉडल नहीं।")],
  [t("Confirm", "पुष्टि"), t("Every number is read back to the worker. Corrections keep the earlier value in the trail.", "हर संख्या वर्कर को पढ़कर सुनाई जाती है। सुधार के बाद भी पुराना आँकड़ा इतिहास में रहता है।")],
  [t("Review", "समीक्षा"), t("A person sees each fact beside its proof and decides whether the record is complete enough to file.", "एक व्यक्ति हर तथ्य को उसके सबूत के साथ देखता है और तय करता है कि रिकॉर्ड जमा करने लायक पूरा है या नहीं।")],
];

const trust = (t: T) => [
  [t("Verified", "सत्यापित"), t("The evidence matches, checks pass, and the worker confirmed any number.", "सबूत मेल खाता है, जाँच पूरी हुई और वर्कर ने हर संख्या की पुष्टि की।")],
  [t("Needs confirmation", "पुष्टि चाहिए"), t("Something was captured but is unconfirmed, was heard poorly, or two readings disagree.", "जानकारी मिली, पर पुष्टि बाकी है, आवाज़ साफ़ नहीं थी, या दो नतीजे अलग हैं।")],
  [t("Unresolved", "अनसुलझा"), t("Missing, contradictory or unusable. Cairn shows the gap and never fills it.", "जानकारी नहीं है, आपस में मेल नहीं खाती या काम की नहीं है। Cairn कमी दिखाता है, उसे खुद नहीं भरता।")],
];

const parts = (t: T) => [
  [t("Worker app, reviewer console", "वर्कर ऐप, रिव्यू कंसोल"), t("Browser (installable web app)", "ब्राउज़र (इंस्टॉल होने वाला वेब ऐप)"), t("Yes", "हाँ")],
  [t("Engine, rules, audit trail", "इंजन, नियम, ऑडिट इतिहास"), t("FastAPI server with SQLite", "SQLite के साथ FastAPI सर्वर"), t("Yes", "हाँ")],
  [t("Speech recognition", "आवाज़ पहचान"), t("Swappable adapter on the server", "सर्वर पर, बदला जा सकने वाला हिस्सा"), t("No. Typing always works", "नहीं। लिखना हमेशा चलता है")],
  [t("Language model", "भाषा मॉडल"), t("Any OpenAI-compatible endpoint", "कोई भी OpenAI-संगत सेवा"), t("No. Off by default", "नहीं। शुरू में बंद रहता है")],
];

export default function HowItWorks() {
  const t = useText();
  const steps = flow(t);
  return (
    <article className="mx-auto max-w-5xl px-5 pb-24 pt-16">
      <h1 className="text-title">{t("How it works", "यह कैसे काम करता है")}</h1>
      <p className="mt-4 max-w-prose text-lead text-muted">{t("A model may suggest what was said. Plain, testable code decides what gets recorded.", "मॉडल बता सकता है कि क्या कहा गया। क्या दर्ज होगा, यह जाँचा जा सकने वाला कोड तय करता है।")}</p>
      <h2 className="mt-14 text-4xl">{t("The path of one fact", "एक तथ्य का रास्ता")}</h2>
      <ol className="mt-6">
        {steps.map(([title, body], i) => (
          <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-4">
            <div className="flex flex-col items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink font-semibold text-ground">{i + 1}</span>
              {i < steps.length - 1 && <span className="w-0.5 flex-1 bg-line" />}
            </div>
            <div className="pb-8 pt-1.5"><h3 className="text-xl">{title}</h3><p className="mt-1 max-w-prose text-muted">{body}</p></div>
          </li>
        ))}
      </ol>
      <h2 className="mt-8 text-4xl">{t("How trust is decided", "भरोसा कैसे तय होता है")}</h2>
      <p className="mt-3 max-w-prose">{t("Trust is worked out from audio quality, agreement between readings, rule results and worker confirmation. No model scores its own work.", "भरोसा आवाज़ की गुणवत्ता, नतीजों के मेल, नियमों और वर्कर की पुष्टि से तय होता है। कोई मॉडल अपने काम को खुद अंक नहीं देता।")}</p>
      <dl className="mt-6 grid gap-6 sm:grid-cols-3">
        {trust(t).map(([name, meaning]) => <div key={name} className="panel"><dt className="text-xl font-semibold">{name}</dt><dd className="mt-2 text-muted">{meaning}</dd></div>)}
      </dl>
      <h2 className="mt-14 text-4xl">{t("What runs where", "क्या कहाँ चलता है")}</h2>
      <div className="table-wrap mt-6"><table>
        <thead><tr><th>{t("Part", "हिस्सा")}</th><th>{t("Runs on", "कहाँ चलता है")}</th><th>{t("Required?", "ज़रूरी?")}</th></tr></thead>
        <tbody>{parts(t).map(([part, where, needed]) => <tr key={part}><td>{part}</td><td>{where}</td><td>{needed}</td></tr>)}</tbody>
      </table></div>
    </article>
  );
}
