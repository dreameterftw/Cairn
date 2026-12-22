import { useQuery } from "@tanstack/react-query";
import { Empty, ErrorNote, Loading } from "../../components/states";
import { ApiError, request } from "../../lib/api";
import { percent, type EvalResults, type EvalSet, type SpeechRun } from "../../lib/evaluation";
import { useText } from "../../lib/prefs";

type T = ReturnType<typeof useText>;

const count = (part: number, whole: number, share: number | null) => `${part} / ${whole} (${percent(share)})`;

function measures(t: T, set: EvalSet) {
  const { extraction: e, contradictions: c, refusal: r, parser: p } = set;
  return [
    [t("Values recorded correctly", "सही दर्ज हुए आँकड़े"), count(e.right, e.expected, e.accuracy)],
    [t("Wrong or invented values", "ग़लत या मनगढ़ंत आँकड़े"), String(e.wrong_values)],
    [t("Contradictions found", "पकड़ी गई असंगतियाँ"), count(c.found, c.total, c.recall)],
    [t("False contradiction alarms", "असंगति की झूठी चेतावनी"), `${c.false_alarms} / ${c.agreeing_cases}`],
    [t("Expert questions caught", "विशेषज्ञ को भेजे गए सवाल"), count(r.caught, r.should_refuse, r.recall)],
    [t("Plain reports wrongly sent to an expert", "बेवजह विशेषज्ञ को भेजी गई बातें"), `${r.false_refusals} / ${r.plain_reports}`],
    [t("Expert questions: precision", "विशेषज्ञ के सवाल: सटीकता"), percent(r.precision)],
    [t("Number phrases parsed", "समझे गए संख्या वाक्यांश"), count(p.right, p.total, p.accuracy)],
  ];
}

function Scores({ t, data }: { t: T; data: EvalResults }) {
  const development = measures(t, data.development);
  const b = data.holdout.baseline;
  const baseline = [count(b.right, b.expected, b.accuracy), String(b.wrong_values), t("No checks", "जाँच नहीं"), "–", t("Cannot refuse", "मना नहीं कर सकता"), "–", "–", t("Not run", "नहीं चलाया")];
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={t("Scores", "नतीजे")}>
      <table>
        <thead><tr>
          <th>{t("Measure", "माप")}</th>
          <th className="text-ink!">{t("Cairn, held-out", "Cairn, अनदेखे वाक्य")}</th>
          <th>{t("Cairn, development", "Cairn, विकास वाले वाक्य")}</th>
          <th>{t("Simple baseline, held-out", "सरल तरीका, अनदेखे वाक्य")}</th>
        </tr></thead>
        <tbody>
          {measures(t, data.holdout).map(([name, value], i) => (
            <tr key={name}><td>{name}</td><td className="font-bold">{value}</td><td className="text-muted">{development[i][1]}</td><td className="text-muted">{baseline[i]}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Speech({ t, runs }: { t: T; runs: SpeechRun[] }) {
  const rows = runs.flatMap((run) => Object.entries(run.languages).map(([lang, score]) => ({ about: run.about, lang, ...score })));
  const names: Record<string, string> = { en: t("English", "अंग्रेज़ी"), hi: t("Hindi", "हिंदी"), hinglish: t("Hinglish", "हिंग्लिश") };
  return (
    <section className="mt-16">
      <h2 className="text-4xl">{t("Speech recognition", "आवाज़ पहचान")}</h2>
      {rows.length === 0 && <p className="mt-3">{t("Not run.", "नहीं चलाया गया।")}</p>}
      {rows.length > 0 && (
        <div className="table-wrap mt-6" tabIndex={0} role="region" aria-label={t("Speech recognition", "आवाज़ पहचान")}><table>
          <thead><tr><th>{t("Voices", "आवाज़ें")}</th><th>{t("Language", "भाषा")}</th><th>{t("Word error rate", "शब्दों की ग़लती दर")}</th><th>{t("Values correct", "सही आँकड़े")}</th><th>{t("Wrong values", "ग़लत आँकड़े")}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.about + r.lang}><td>{r.about}</td><td>{names[r.lang] ?? r.lang}</td><td>{percent(r.word_error_rate)}</td><td>{count(r.values_right, r.values_expected, r.values_right / r.values_expected)}</td><td>{r.wrong_values}</td></tr>)}</tbody>
        </table></div>
      )}
      {rows.every((r) => r.lang === "en") && <p className="mt-4 max-w-prose font-semibold">{t("Hindi and Hinglish speech has not been measured yet. Computer voices are also easier to follow than people on a site.", "हिंदी और हिंग्लिश आवाज़ की जाँच अभी नहीं हुई। कंप्यूटर की आवाज़ समझना साइट पर लोगों को समझने से आसान भी होता है।")}</p>}
    </section>
  );
}

function Failures({ t, data }: { t: T; data: EvalResults }) {
  const rows = (["holdout", "development"] as const).flatMap((set) => data[set].failures.map((f) => ({ ...f, set })));
  return (
    <section className="mt-16">
      <h2 className="text-4xl">{t("Failures", "नाकामियाँ")}</h2>
      <p className="mt-3 max-w-prose text-muted">{t("Every case that went wrong, with nothing removed.", "हर ग़लत नतीजा, कुछ भी हटाए बिना।")}</p>
      <div className="table-wrap mt-6" tabIndex={0} role="region" aria-label={t("Failures", "नाकामियाँ")}>
        <table>
          <thead><tr><th>{t("Set", "समूह")}</th><th>{t("Said", "क्या कहा गया")}</th><th>{t("What went wrong", "क्या ग़लत हुआ")}</th></tr></thead>
          <tbody>{rows.map((f, i) => (
            <tr key={i}><td>{f.set === "holdout" ? t("Held-out", "अनदेखे") : t("Development", "विकास")}</td><td>“{f.say}”</td><td className="text-muted">{f.problem}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function Rounds({ t, data }: { t: T; data: EvalResults }) {
  return (
    <section className="mt-16">
      <h2 className="text-4xl">{t("Earlier blind rounds", "पहले के दौर")}</h2>
      <p className="mt-3 max-w-prose">{t(
        "Each round used new sentences. We fixed what failed, then tested again on sentences the engine had not seen. The rounds differ in difficulty, so do not read them as a trend.",
        "हर दौर में नए वाक्य थे। जो ग़लत हुआ उसे सुधारा, फिर नए अनदेखे वाक्यों पर जाँचा। हर दौर की कठिनाई अलग थी, इसलिए इन्हें सुधार का रुझान न मानें।",
      )}</p>
      <div className="table-wrap mt-6"><table>
        <thead><tr><th>{t("Round", "दौर")}</th><th>{t("Values correct", "सही आँकड़े")}</th><th>{t("Wrong values", "ग़लत आँकड़े")}</th><th>{t("Expert questions caught", "पकड़े गए सवाल")}</th></tr></thead>
        <tbody>{data.blind_rounds.map((r, i) => (
          <tr key={r.round}><td>{i + 1}</td><td>{percent(r.values.accuracy)}</td><td>{r.values.wrong_values}</td><td>{percent(r.refusal.recall)}</td></tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

function Results({ t, data }: { t: T; data: EvalResults }) {
  const facts = [
    [t("Time per sentence", "प्रति वाक्य समय"), `${data.latency_ms.median} ms`, t(`Median. 95% finish within ${data.latency_ms.p95} ms. Excludes network and speech recognition.`, `माध्यिका। 95% वाक्य ${data.latency_ms.p95} ms में पूरे। नेटवर्क और आवाज़ पहचान शामिल नहीं।`)],
    [t("Paid services used", "सशुल्क सेवाएँ"), "0", t("This run used rules only. No language model was called.", "इस जाँच में केवल नियम चले। कोई भाषा मॉडल नहीं चला।")],
  ];
  return (
    <>
      <p className="mb-10 max-w-prose text-lead text-muted">{t(
        `${data.holdout.cases} typed sentences the engine had never seen. They were written by a separate AI agent that saw only the task packs, and were run once. No real worker said them, so expect lower scores on site.`,
        `${data.holdout.cases} लिखे हुए वाक्य जो इंजन ने पहले नहीं देखे थे। इन्हें एक अलग AI एजेंट ने केवल टास्क पैक देखकर लिखा और एक ही बार चलाया गया। ये असली वर्कर के शब्द नहीं हैं, इसलिए साइट पर नतीजे कम हो सकते हैं।`,
      )}</p>
      <Scores t={t} data={data} />
      <p className="mt-4 max-w-prose text-sm text-muted">{t(
        "Development sentences were used to fix bugs, so their score proves little. The baseline takes the digits after a keyword and does not represent any product.",
        "विकास वाले वाक्यों से ग़लतियाँ सुधारी गईं, इसलिए उनका नतीजा ज़्यादा मायने नहीं रखता। सरल तरीका शब्द के बाद के अंक उठाता है, और किसी उत्पाद जैसा नहीं है।",
      )}</p>
      <dl className="mt-14 grid gap-8 sm:grid-cols-2">
        {facts.map(([name, value, note]) => (
          <div key={name}><dt className="font-semibold">{name}</dt><dd><span className="display text-5xl">{value}</span><p className="mt-1 text-muted">{note}</p></dd></div>
        ))}
      </dl>
      <Speech t={t} runs={Object.values(data.speech)} />
      <Failures t={t} data={data} />
      <Rounds t={t} data={data} />
      <p className="mt-10 text-sm text-muted">{t("Run on", "जाँच की तारीख़")} {data.ran_at.slice(0, 10)}, {data.machine}. <code>python eval/run_eval.py</code></p>
    </>
  );
}

export default function Evaluation() {
  const t = useText();
  const { data, error, refetch } = useQuery({ queryKey: ["evaluation"], queryFn: () => request<EvalResults>("/eval/results") });
  const notRun = error instanceof ApiError && error.status === 404;
  return (
    <article className="mx-auto max-w-6xl px-5 pb-24 pt-16">
      <h1 className="mb-6 text-title">{t("Evaluation", "मूल्यांकन")}</h1>
      {data && <Results t={t} data={data} />}
      {!data && !error && <Loading />}
      {notRun && <Empty title={t("Not run yet", "अभी नहीं चलाया गया")}>{t("Results appear here only after the evaluation has actually been run.", "नतीजे यहाँ तभी दिखेंगे जब मूल्यांकन सच में चलाया जाएगा।")}</Empty>}
      {error && !notRun && <ErrorNote error={error} onRetry={() => void refetch()} />}
    </article>
  );
}
