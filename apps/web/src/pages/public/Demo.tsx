import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorNote, Loading } from "../../components/states";
import { API } from "../../lib/api";
import { runScenario, scenarios, type Scenario, type Step, type StepResult } from "../../lib/demo";
import { usePick, useText } from "../../lib/prefs";
import { STRESS } from "../../lib/stress";

function Input({ step }: { step: Step }) {
  const t = useText();
  if (step.do === "photo") return <img src={`${API}/demo/files/photos/${step.file}`} alt={t("Synthetic demo drawing", "कृत्रिम डेमो चित्र")} className="mt-2 h-36 rounded-xl" />;
  if (step.do === "audio") return <p className="mt-1 text-muted">{t("Clip: ", "क्लिप: ")}{step.file} <span className="text-sm">({t("tones and noise with a scripted transcript, not real speech", "असली आवाज़ नहीं, लिखे हुए शब्दों वाली ध्वनि")})</span></p>;
  const said = step.text ?? step.question ?? (step.values && Object.entries(step.values).map(([k, v]) => `${k}: ${v}`).join(", "));
  return said ? <p className="mt-1 text-lg">“{said}”</p> : null;
}

function Result({ result }: { result: StepResult }) {
  const t = useText();
  const pick = usePick();
  return (
    <li className="settle border-l-4 border-line py-1 pl-5">
      <p className="font-semibold">{pick(result.step.note)}</p>
      <Input step={result.step} />
      {result.reply && <p className="mt-2 rounded-2xl bg-sunk px-4 py-2">{pick(result.reply)}</p>}
      <ul className="mt-2 space-y-1">
        {result.outcomes.map((o) => (
          <li key={o.check.path + String(o.check.equals)} className={o.passed ? "" : "font-semibold text-alert"}>
            {o.passed ? "✓" : "✗"} {pick(o.check.means)} <span className="font-mono text-xs text-muted">{o.check.path} = {JSON.stringify(o.actual)}{!o.passed && ` ${t("expected", "अपेक्षित")} ${JSON.stringify(o.check.equals ?? o.check.contains)}`}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Runner({ scenario, autoStart }: { scenario: Scenario; autoStart: boolean }) {
  const t = useText();
  const pick = usePick();
  const about = STRESS.find((s) => s.id === scenario.id);
  const [results, setResults] = useState<StepResult[]>([]);
  const started = useRef(false);
  const run = useMutation({ mutationFn: () => { setResults([]); return runScenario(scenario, (r) => setResults((all) => [...all, r])); } });
  const { mutate } = run;
  useEffect(() => { if (autoStart && !started.current) { started.current = true; mutate(); } }, [autoStart, mutate]);
  const checks = results.flatMap((r) => r.outcomes);
  const passed = checks.filter((c) => c.passed).length;
  return (
    <section id={scenario.id} className="scroll-mt-6 border-t-2 border-line py-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="text-2xl">{pick(scenario.title)}</h2>{about && <p className="text-muted">{t(about.enBody, about.hiBody)}</p>}</div>
        <button className="btn btn-primary" disabled={run.isPending} onClick={() => mutate()}>{run.isPending ? t("Running…", "चल रहा है…") : run.data ? t("Run again", "फिर चलाएँ") : t("Run", "चलाएँ")}</button>
      </div>
      {results.length > 0 && <ol className="mt-5 space-y-5">{results.map((r, i) => <Result key={i} result={r} />)}</ol>}
      {run.isError && <div className="mt-4"><ErrorNote error={run.error} /></div>}
      {run.data && (
        <p role="status" className="mt-5 text-lg"><strong>{t(`${passed} of ${checks.length} checks behaved as expected.`, `${checks.length} में से ${passed} जाँच सही रहीं।`)}</strong>{" "}
          <Link to={`/app/s/${run.data}/dossier`}>{t("See the report", "रिपोर्ट देखें")}</Link>{", "}<Link to={`/audit/${run.data}`}>{t("see the audit trail", "ऑडिट ट्रेल देखें")}</Link></p>
      )}
    </section>
  );
}

export default function Demo() {
  const t = useText();
  const [params] = useSearchParams();
  const wanted = params.get("run");
  const list = useQuery({ queryKey: ["scenarios"], queryFn: scenarios });
  useEffect(() => { if (list.data && wanted) document.getElementById(wanted)?.scrollIntoView(); }, [list.data, wanted]);
  return (
    <article className="mx-auto max-w-4xl px-5 pb-20 pt-8">
      <h1 className="text-5xl">{t("Stress lab", "स्ट्रेस लैब")}</h1>
      <p className="mt-4 max-w-prose text-xl text-muted">{t("Each run creates a real record through the same API the worker app uses. Everything fed in is synthetic.", "हर बार वर्कर ऐप वाले API से एक असली रिकॉर्ड बनता है। डाला गया सारा डेटा कृत्रिम है।")}</p>
      <div className="mt-8">
        {list.isPending && <Loading />}
        {list.isError && <ErrorNote error={list.error} onRetry={() => void list.refetch()} />}
        {list.data?.map((s) => <Runner key={s.id} scenario={s} autoStart={wanted === s.id} />)}
      </div>
    </article>
  );
}
