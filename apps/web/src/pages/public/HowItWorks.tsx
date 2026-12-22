import { useText } from "../../lib/prefs";

const FLOW = [
  ["Task pack", "A YAML file supplies the checklist, fields, rules and limits. The engine contains no task knowledge."],
  ["Capture", "Speech becomes a timestamped transcript. Photos are checked for blur, exposure, size and reuse."],
  ["Extract", "Rules find values and keep the exact words used. An optional language model can give a second reading."],
  ["Check", "If the quoted words are not in the transcript, the value is thrown away and Cairn asks again."],
  ["Validate", "Required fields, ranges, formulas and contradictions are checked by plain code, never by a model."],
  ["Confirm", "Every number is read back to the worker. Corrections keep the earlier value in the trail."],
  ["Review", "A person sees each fact beside its proof and decides whether the record is complete enough to file."],
];

const TRUST = [
  ["Verified", "The evidence matches, checks pass, and the worker confirmed any number."],
  ["Needs confirmation", "Something was captured but is unconfirmed, was heard poorly, or two readings disagree."],
  ["Unresolved", "Missing, contradictory or unusable. Cairn shows the gap and never fills it."],
];

export default function HowItWorks() {
  const t = useText();
  return (
    <article className="mx-auto max-w-4xl px-5 pb-20 pt-8">
      <h1 className="text-5xl">{t("How it works", "यह कैसे काम करता है")}</h1>
      <p className="mt-4 max-w-prose text-xl text-muted">{t("A model may suggest what was said. Plain, testable code decides what gets recorded.", "मॉडल बता सकता है कि क्या कहा गया। क्या दर्ज होगा, यह जाँचा जा सकने वाला कोड तय करता है।")}</p>
      <h2 className="mt-14 text-3xl">{t("The path of one fact", "एक तथ्य का रास्ता")}</h2>
      <ol className="mt-6">
        {FLOW.map(([title, body], i) => (
          <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-4">
            <div className="flex flex-col items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink font-semibold text-ground">{i + 1}</span>
              {i < FLOW.length - 1 && <span className="w-0.5 flex-1 bg-line" />}
            </div>
            <div className="pb-8 pt-1.5"><h3 className="text-xl">{title}</h3><p className="mt-1 max-w-prose text-muted">{body}</p></div>
          </li>
        ))}
      </ol>
      <h2 className="mt-8 text-3xl">{t("How trust is decided", "भरोसा कैसे तय होता है")}</h2>
      <p className="mt-3 max-w-prose">Trust is worked out from audio quality, agreement between readings, rule results and worker confirmation. No model scores its own work.</p>
      <dl className="mt-6 grid gap-6 sm:grid-cols-3">
        {TRUST.map(([name, meaning]) => <div key={name} className="panel"><dt className="text-xl font-semibold">{name}</dt><dd className="mt-2 text-muted">{meaning}</dd></div>)}
      </dl>
      <h2 className="mt-14 text-3xl">{t("What runs where", "क्या कहाँ चलता है")}</h2>
      <div className="table-wrap mt-6"><table>
        <thead><tr><th>Part</th><th>Runs on</th><th>Required?</th></tr></thead>
        <tbody>
          <tr><td>Worker app, reviewer console</td><td>Browser (installable web app)</td><td>Yes</td></tr>
          <tr><td>Engine, rules, audit trail</td><td>FastAPI server with SQLite</td><td>Yes</td></tr>
          <tr><td>Speech recognition</td><td>Swappable adapter on the server</td><td>No. Typing always works</td></tr>
          <tr><td>Language model</td><td>Any OpenAI-compatible endpoint</td><td>No. Off by default</td></tr>
        </tbody>
      </table></div>
    </article>
  );
}
