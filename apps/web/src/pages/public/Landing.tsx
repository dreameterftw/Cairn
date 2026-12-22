import { Link } from "react-router-dom";
import { StoneStack, type StoneItem } from "../../components/StoneStack";
import { useText } from "../../lib/prefs";
import { STRESS } from "../../lib/stress";

type T = ReturnType<typeof useText>;

function heroStones(t: T): StoneItem[] {
  return [
    { id: "photo", label: t("Formwork photo", "शटरिंग की फ़ोटो"), detail: t("sharp, taken on site", "साफ़, साइट पर ली गई"), state: "verified" },
    { id: "length", label: t("Length 12 m", "लंबाई 12 मी"), detail: t("“lambai barah meter” at 0:04", "“लंबाई बारह मीटर”, 0:04 पर"), state: "verified" },
    { id: "width", label: t("Width 3 m", "चौड़ाई 3 मी"), detail: t("“chaudai teen meter” at 0:07", "“चौड़ाई तीन मीटर”, 0:07 पर"), state: "verified" },
    { id: "crew", label: t("Crew: 15 or 50?", "मज़दूर: 15 या 50?"), detail: t("sounds alike, please tap", "सुनने में एक जैसे, चुनें"), state: "confirm" },
    { id: "depth", label: t("Depth not heard", "गहराई सुनाई नहीं दी"), detail: t("left empty, never guessed", "खाली छोड़ा, अंदाज़ा नहीं"), state: "open" },
  ];
}

function Hero({ t }: { t: T }) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
      <div>
        <h1 className="text-5xl sm:text-6xl xl:text-7xl">
          <span className="block">{t("Mark the path.", "रास्ता दिखाओ।")}</span>{" "}
          <span className="block">{t("Prove every step.", "हर कदम का सबूत दो।")}</span>
        </h1>
        <p className="mt-6 max-w-xl text-xl text-muted">{t(
          "Field reports arrive late, with missing values and misheard numbers. Cairn walks the worker through the job by voice and photo, and asks for what is missing while they are still on site.",
          "साइट की रिपोर्ट देर से आती है, उसमें माप छूटे होते हैं और आँकड़े ग़लत सुने जाते हैं। Cairn आवाज़ और फ़ोटो से काम पूरा करवाता है, और जो छूटा है उसे साइट पर ही पूछ लेता है।",
        )}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/app" className="btn btn-primary text-lg">{t("Try the worker app", "वर्कर ऐप चलाएँ")}</Link>
          <Link to="/review" className="btn btn-quiet text-lg">{t("Open reviewer console", "रिव्यू कंसोल खोलें")}</Link>
        </div>
      </div>
      <figure className="mx-auto w-full max-w-md">
        <StoneStack items={heroStones(t)} />
        <figcaption className="mt-4 text-center text-sm text-muted">{t("Illustrative example. Each stone is one fact and its proof.", "केवल उदाहरण। हर पत्थर एक तथ्य और उसका सबूत है।")}</figcaption>
      </figure>
    </section>
  );
}

function Steps({ t }: { t: T }) {
  const steps = [
    [t("Say it your way", "अपने तरीके से बोलें"), t("Speak Hindi, English or both. One sentence can answer several questions. “Dhai meter” is understood as 2.5 m.", "हिंदी, अंग्रेज़ी या दोनों बोलें। एक वाक्य में कई जवाब दे सकते हैं। “ढाई मीटर” यानी 2.5 मी।")],
    [t("Fix it on the spot", "वहीं ठीक करें"), t("Cairn reads every number back, rejects blurred photos and points out values that disagree.", "Cairn हर आँकड़ा दोहराकर पूछता है, धुंधली फ़ोटो लौटाता है और न मिलते आँकड़े बताता है।")],
    [t("Send a report with proof", "सबूत के साथ रिपोर्ट भेजें"), t("The reviewer clicks any fact to see the words or photo behind it. Open questions stay visible.", "रिव्यूअर किसी भी तथ्य पर क्लिक करके उसके पीछे के शब्द या फ़ोटो देख सकता है। अधूरे सवाल छिपते नहीं।")],
  ];
  return (
    <section className="bg-surface py-20">
      <div className="mx-auto max-w-6xl px-5">
        <h2 className="text-4xl">{t("From site to file in three steps", "साइट से फ़ाइल तक, तीन कदम में")}</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title}>
              <span className="text-4xl font-bold text-amber-ink">{i + 1}</span>
              <h3 className="mt-2 text-2xl">{title}</h3>
              <p className="mt-2 text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function StressButtons({ t }: { t: T }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h2 className="text-4xl">{t("Try to break it", "इसे परखकर देखें")}</h2>
      <p className="mt-3 max-w-prose text-muted">{t("Five hard conditions, replayed through the real system with synthetic data.", "पाँच मुश्किल हालात, कृत्रिम डेटा के साथ असली सिस्टम पर।")}</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {STRESS.map((s) => (
          <li key={s.id}>
            <Link to={`/demo?run=${s.id}`} className="grid items-center gap-x-6 px-2 py-5 no-underline hover:bg-surface sm:grid-cols-[18rem_1fr_auto]">
              <span className="text-xl font-semibold">{t(s.en, s.hi)}</span>
              <span className="text-muted">{t(s.enBody, s.hiBody)}</span>
              <span className="font-semibold text-amber-ink">{t("Run", "चलाएँ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TrustStrip({ t }: { t: T }) {
  const items = [
    [t("It knows its limits", "अपनी सीमा जानता है"), t("Safety, engineering, medical, legal and money questions go to a named expert role. Cairn does not answer them.", "सुरक्षा, इंजीनियरिंग, मेडिकल, क़ानूनी और पैसे के सवाल विशेषज्ञ के पास जाते हैं। Cairn जवाब नहीं देता।")],
    [t("It keeps little", "कम डेटा रखता है"), t("Audio is deleted after transcription unless the worker chooses to keep it. No worker IDs.", "लिखने के बाद आवाज़ मिटा दी जाती है, जब तक वर्कर उसे रखना न चाहे। कोई वर्कर ID नहीं।")],
    [t("Changes leave a mark", "हर बदलाव दिखता है"), t("Every event is chained to the one before it. The final code is printed on the report, so later edits show up.", "हर घटना पिछली से जुड़ी होती है। आख़िरी कोड रिपोर्ट पर छपता है, इसलिए बाद का बदलाव पकड़ में आता है।")],
  ];
  return (
    <section className="bg-[#2a2724] py-20 text-[#f1eeea]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-3">
        {items.map(([title, body]) => (
          <div key={title}><h3 className="text-2xl text-amber">{title}</h3><p className="mt-3">{body}</p></div>
        ))}
        <Link to="/trust" className="font-semibold text-amber underline underline-offset-4 md:col-span-3">{t("Read what Cairn will never decide", "Cairn क्या कभी तय नहीं करेगा, पढ़ें")}</Link>
      </div>
    </section>
  );
}

function Comparison({ t }: { t: T }) {
  const rows = [
    [t("Voice notes into a form", "आवाज़ से फ़ॉर्म भरना"), t("Yes. Procore and Sitemate both offer it", "हाँ। Procore और Sitemate दोनों में है"), t("Yes", "हाँ")],
    [t("Flags uncertain fields", "अनिश्चित जवाब दिखाना"), t("Sitemate says its AI does", "Sitemate के अनुसार उसका AI करता है"), t("Yes, with the reason shown", "हाँ, कारण के साथ")],
    [t("Each value linked to the exact words or photo", "हर आँकड़ा सही शब्दों या फ़ोटो से जुड़ा"), t("Not described on the pages we read", "हमने जो पेज पढ़े उनमें नहीं मिला"), t("Yes. No matching quote, no fact", "हाँ। शब्द न मिलें तो तथ्य नहीं")],
    [t("Dedh, dhai, saade teen", "डेढ़, ढाई, साढ़े तीन"), t("Not described on the pages we read", "हमने जो पेज पढ़े उनमें नहीं मिला"), t("Yes, with a tested parser", "हाँ, जाँचे हुए पार्सर से")],
    [t("Mature project management, integrations and support", "पूरा प्रोजेक्ट प्रबंधन, इंटीग्रेशन और सहायता"), t("Yes, and far ahead of us", "हाँ, हमसे बहुत आगे"), t("No. Cairn is a prototype", "नहीं। Cairn एक प्रोटोटाइप है")],
  ];
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h2 className="text-4xl">{t("How it compares", "तुलना")}</h2>
      <div className="table-wrap mt-8" tabIndex={0} role="region" aria-label={t("Comparison table", "तुलना तालिका")}>
        <table>
          <thead><tr><th>{t("What you need", "ज़रूरत")}</th><th>{t("Established field tools", "मौजूदा टूल")}</th><th className="text-ink!">Cairn</th></tr></thead>
          <tbody>{rows.map(([need, them, us]) => <tr key={need}><td className="font-semibold">{need}</td><td className="text-muted">{them}</td><td>{us}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-muted">{t("From public product pages seen in December 2026. We did not test these products. ", "दिसंबर 2026 में देखे गए सार्वजनिक पेजों से। हमने ये उत्पाद ख़ुद नहीं जाँचे। ")}
        <a className="underline" href="https://www.procore.com/ai/agents/daily-log">Procore</a>{", "}
        <a className="underline" href="https://sitemate.com/agents/storm/">Sitemate</a>
      </p>
    </section>
  );
}

export default function Landing() {
  const t = useText();
  return <><Hero t={t} /><Steps t={t} /><StressButtons t={t} /><TrustStrip t={t} /><Comparison t={t} /></>;
}
