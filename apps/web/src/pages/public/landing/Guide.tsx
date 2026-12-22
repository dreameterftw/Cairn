import { Link } from "react-router-dom";
import { useText } from "../../../lib/prefs";

/** What the product does, in plain words. */
export function Features() {
  const t = useText();
  const items = [
    [t("Speak normally", "जैसे बोलते हैं, वैसे बोलें"), t("Hindi, English or a mix. “Lambai dhai meter” is recorded as 2.5 m, and one sentence can answer several questions.", "हिंदी, अंग्रेज़ी या दोनों। “लंबाई ढाई मीटर” 2.5 m दर्ज होता है, और एक वाक्य में कई जवाब दे सकते हैं।")],
    [t("Catch mistakes on site", "ग़लती वहीं पकड़ें"), t("Every number is read back. Blurred photos and values that disagree are pointed out right away.", "हर संख्या पढ़कर सुनाई जाती है। धुंधली फ़ोटो और मेल न खाते आँकड़े तुरंत बताए जाते हैं।")],
    [t("See the proof", "सबूत देखें"), t("Each value opens the exact words or photo behind it. Later changes show up in the audit trail.", "हर आँकड़े के पीछे के शब्द या फ़ोटो खुल जाते हैं। बाद के बदलाव ऑडिट इतिहास में दिखते हैं।")],
    [t("Keep working offline", "बिना नेटवर्क काम करें"), t("Answers and photos wait on the phone and are sent when the connection returns.", "जवाब और फ़ोटो फ़ोन में रहते हैं और नेटवर्क आने पर भेज दिए जाते हैं।")],
    [t("Get a person when it matters", "ज़रूरत पर इंसान से पूछें"), t("Safety and engineering questions go to a named expert. A danger button offers a 112 call first.", "सुरक्षा और इंजीनियरिंग के सवाल तय विशेषज्ञ को जाते हैं। ख़तरे का बटन पहले 112 पर कॉल का विकल्प देता है।")],
    [t("Add your own checklist", "अपनी चेकलिस्ट जोड़ें"), t("Paste a checklist into Pack Studio, try it out, and give it to workers. No code needed.", "Pack Studio में चेकलिस्ट चिपकाएँ, आज़माएँ और वर्कर को दें। कोड की ज़रूरत नहीं।")],
  ];
  return (
    <section className="mx-auto max-w-7xl px-5 py-24">
      <h2 className="max-w-[16ch] text-title">{t("What Cairn does for you.", "Cairn आपके लिए क्या करता है।")}</h2>
      <p className="mt-5 max-w-prose text-lead text-muted">{t("Cairn is a web app for checklist work, such as recording a site before a concrete pour or an AC service visit. The worker speaks and takes photos. The office gets a record it can check.", "Cairn चेकलिस्ट वाले काम का वेब ऐप है, जैसे ढलाई से पहले साइट का रिकॉर्ड या एसी सर्विस। वर्कर बोलता है और फ़ोटो लेता है। दफ़्तर को ऐसा रिकॉर्ड मिलता है जिसे जाँचा जा सके।")}</p>
      <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([title, body]) => <li key={title} className="border-t border-line pt-4"><h3 className="text-xl font-semibold">{title}</h3><p className="mt-2 text-muted">{body}</p></li>)}
      </ul>
    </section>
  );
}

/** Step-by-step instructions for each kind of user. */
export function HowToUse() {
  const t = useText();
  const roles = [
    {
      who: t("On site", "साइट पर"), to: "/app", go: t("Open the worker app", "वर्कर ऐप खोलें"),
      steps: [
        t("Choose the job and the language you will speak, then press Start.", "काम और अपनी भाषा चुनें, फिर शुरू करें दबाएँ।"),
        t("Tap the microphone and answer, or type.", "माइक दबाकर जवाब दें, या लिखें।"),
        t("Check what was heard. Say yes, or just say the correction.", "जो सुना गया उसे देखें। हाँ कहें, या सही जवाब बोल दें।"),
        t("Take the photos it asks for.", "जो फ़ोटो माँगी जाए, वह लें।"),
        t("Clear the open items and send the report.", "बाकी चीज़ें पूरी करें और रिपोर्ट भेजें।"),
      ],
    },
    {
      who: t("In the office", "दफ़्तर में"), to: "/review", go: t("Open the reviewer console", "रिव्यू कंसोल खोलें"),
      steps: [
        t("Enter the reviewer passcode, if your server has one.", "सर्वर पर पासकोड हो तो उसे डालें।"),
        t("Pick a record that is waiting for you.", "अपनी समीक्षा के लिए रुका रिकॉर्ड चुनें।"),
        t("Click a value to see the words or photo behind it.", "किसी आँकड़े पर क्लिक करके उसके शब्द या फ़ोटो देखें।"),
        t("Send items back with a note, or accept the record for filing.", "नोट के साथ वापस भेजें, या रिकॉर्ड फ़ाइल के लिए स्वीकार करें।"),
      ],
    },
    {
      who: t("Setting up a new task", "नया काम जोड़ना"), to: "/studio", go: t("Open Pack Studio", "Pack Studio खोलें"),
      steps: [
        t("Paste your checklist, one item per line.", "अपनी चेकलिस्ट चिपकाएँ, हर लाइन में एक चीज़।"),
        t("Adjust the wording, limits and expert role.", "शब्द, सीमाएँ और विशेषज्ञ की भूमिका ठीक करें।"),
        t("Try a few sentences the way a worker would say them.", "वर्कर की तरह कुछ वाक्य आज़माएँ।"),
        t("Make it available to workers.", "इसे वर्कर के लिए उपलब्ध करें।"),
      ],
    },
  ];
  const phrases = [
    ["lambai barah meter, chaudai teen meter", t("Fills in two answers at once", "एक साथ दो जवाब भर देता है")],
    ["nahi, lambai chaudah meter", t("Corrects the length and keeps the old value in the history", "लंबाई सुधारता है और पुराना आँकड़ा इतिहास में रखता है")],
    ["dhalai kar dein kya?", t("Goes to the site engineer. Cairn will not answer it", "साइट इंजीनियर को जाता है। Cairn इसका जवाब नहीं देता")],
  ];
  return (
    <section id="how-to-use" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24">
      <h2 className="text-title">{t("How to use it", "इस्तेमाल कैसे करें")}</h2>
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {roles.map((r) => (
          <section key={r.to} className="placard flex flex-col p-6">
            <h3 className="display text-4xl">{r.who}</h3>
            <ol className="mt-6 flex-1 space-y-4">
              {r.steps.map((s, i) => <li key={s} className="grid grid-cols-[2rem_1fr] gap-3"><span aria-hidden className="grid size-8 place-items-center rounded-full bg-amber font-semibold text-umber">{i + 1}</span><span className="pt-0.5">{s}</span></li>)}
            </ol>
            <Link to={r.to} className="btn btn-quiet mt-8 w-full">{r.go}</Link>
          </section>
        ))}
      </div>
      <h3 className="mt-14 text-2xl font-semibold">{t("Try these in the pre-pour job", "ढलाई से पहले वाले काम में ये आज़माएँ")}</h3>
      <dl className="mt-4 divide-y divide-line border-y border-line">
        {phrases.map(([say, result]) => <div key={say} className="grid gap-1 py-4 md:grid-cols-2 md:gap-8"><dt className="text-lg font-semibold">“{say}”</dt><dd className="text-muted">{result}</dd></div>)}
      </dl>
    </section>
  );
}

export function Questions() {
  const t = useText();
  const items = [
    [t("Do I need to install anything?", "क्या कुछ इंस्टॉल करना होगा?"), t("No. It runs in the browser. You can add it to your phone’s home screen so it also opens offline.", "नहीं। यह ब्राउज़र में चलता है। इसे फ़ोन की होम स्क्रीन पर जोड़ सकते हैं, तब यह बिना नेटवर्क भी खुलता है।")],
    [t("Is my voice kept?", "क्या मेरी आवाज़ रखी जाती है?"), t("Recordings are deleted once they are written down, unless you choose to keep them for the reviewer.", "लिखने के बाद रिकॉर्डिंग मिटा दी जाती है, जब तक आप उसे रिव्यूअर के लिए रखना न चुनें।")],
    [t("What if speech is not understood?", "आवाज़ समझ न आए तो?"), t("Cairn asks again, and you can always type. This public demo has no speech model, so typing works best here.", "Cairn फिर पूछता है, और आप हमेशा लिख सकते हैं। इस सार्वजनिक डेमो में आवाज़ का मॉडल नहीं है, इसलिए यहाँ लिखना बेहतर है।")],
    [t("Does it approve the work?", "क्या यह काम को मंज़ूरी देता है?"), t("Never. It checks whether the record is complete. People decide the rest.", "कभी नहीं। यह केवल देखता है कि रिकॉर्ड पूरा है या नहीं। बाकी फ़ैसला लोग करते हैं।")],
    [t("Can I use it for real jobs today?", "क्या इसे आज असली काम में ले सकते हैं?"), t("Not yet. This is a prototype with made-up limits, and records on the demo server can be cleared at any time.", "अभी नहीं। यह काल्पनिक सीमाओं वाला प्रोटोटाइप है, और डेमो सर्वर के रिकॉर्ड कभी भी मिट सकते हैं।")],
  ];
  return (
    <section className="mx-auto max-w-7xl px-5 pb-28">
      <h2 className="text-title">{t("Common questions", "आम सवाल")}</h2>
      <div className="mt-8 divide-y divide-line border-y border-line">
        {items.map(([q, a]) => <details key={q} className="group py-2"><summary className="min-h-12 cursor-pointer py-3 text-xl font-semibold">{q}</summary><p className="max-w-prose pb-4 text-muted">{a}</p></details>)}
      </div>
    </section>
  );
}
