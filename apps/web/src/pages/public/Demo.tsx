import { useMutation, useQuery } from "@tanstack/react-query";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { ErrorNote, Loading } from "../../components/states";
import { Waveform } from "../../components/Waveform";
import { demoFile, runScenario, scenarios, type Outcome, type Scenario, type Step, type StepResult } from "../../lib/demo";
import { usePick, useText } from "../../lib/prefs";
import { STRESS } from "../../lib/stress";

/** An address inside the page for a file that the run has already downloaded. */
function useDemoFile(folder: "audio" | "photos", name: string) {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    let made: string | undefined;
    let left = false;
    void demoFile(folder, name).then((blob) => { if (!left) setAddress(made = URL.createObjectURL(blob)); }, () => undefined);
    return () => { left = true; if (made) URL.revokeObjectURL(made); };
  }, [folder, name]);
  return address;
}

function Photo({ name }: { name: string }) {
  const t = useText();
  const src = useDemoFile("photos", name);
  return src ? <img src={src} alt={t("Synthetic demo drawing", "कृत्रिम डेमो चित्र")} className="mt-3 max-h-56 rounded-xl" /> : null;
}

function Sound({ name }: { name: string }) {
  const src = useDemoFile("audio", name);
  return src ? <Waveform src={src} /> : <div className="mt-3 h-14" />;
}

function Input({ step }: { step: Step }) {
  const t = useText();
  if (step.do === "photo") return <Photo name={step.file!} />;
  if (step.do === "audio") return <><Sound name={step.file!} /><p className="mt-2 text-sm text-muted">{t("Tones and noise with a scripted transcript, not real speech.", "असली आवाज़ नहीं, लिखे हुए शब्दों वाली ध्वनि।")}</p></>;
  const said = step.text ?? step.question ?? (step.values && Object.entries(step.values).map(([k, v]) => `${k}: ${v}`).join(", "));
  return said ? <p className="mt-2 text-xl">“{said}”</p> : null;
}

function CheckRow({ outcome }: { outcome: Outcome }) {
  const t = useText();
  const pick = usePick();
  const { check, actual, passed } = outcome;
  return (
    <tr>
      <td className={`font-semibold ${passed ? "text-ok-ink" : "text-alert"}`}><span className="flex gap-2"><span aria-label={passed ? t("As expected", "जैसा चाहिए था") : t("Not as expected", "जैसा चाहिए था वैसा नहीं")}>{passed ? "✓" : "✗"}</span>{pick(check.means)}</span></td>
      <td className="font-mono text-xs">{JSON.stringify("contains" in check ? check.contains : check.equals)}</td>
      <td className="font-mono text-xs">{JSON.stringify(actual)}</td>
    </tr>
  );
}

function Result({ result, index }: { result: StepResult; index: number }) {
  const t = useText();
  const pick = usePick();
  return (
    <m.li initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="placard grid overflow-hidden md:grid-cols-2">
      <div className="p-5"><p className="accession">{t("Input", "इनपुट")} {index + 1}</p><p className="mt-1 font-semibold">{pick(result.step.note)}</p><Input step={result.step} /></div>
      <div className="border-line bg-sunk p-5 max-md:border-t md:border-l">
        <p className="accession">{t("Cairn", "Cairn")}</p>
        {result.reply && <p className="mt-1 text-lg">{pick(result.reply)}</p>}
        <div className="table-wrap mt-3"><table className="text-sm">
          <thead><tr><th>{t("Behaviour", "व्यवहार")}</th><th>{t("Expected", "अपेक्षित")}</th><th>{t("Actual", "असल")}</th></tr></thead>
          <tbody>{result.outcomes.map((o) => <CheckRow key={o.check.path + String(o.check.equals)} outcome={o} />)}</tbody>
        </table></div>
      </div>
    </m.li>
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
    <section id={scenario.id} className="scroll-mt-24 border-t border-line py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="text-4xl">{pick(scenario.title)}</h2>{about && <p className="mt-2 text-muted">{t(about.enBody, about.hiBody)}</p>}</div>
        <button className="btn btn-primary" disabled={run.isPending} onClick={() => mutate()}>{run.isPending ? t("Running…", "चल रहा है…") : run.data ? t("Run again", "फिर चलाएँ") : t("Run", "चलाएँ")}</button>
      </div>
      {results.length > 0 && <ol className="mt-6 space-y-4">{results.map((r, i) => <Result key={i} result={r} index={i} />)}</ol>}
      {run.isError && <div className="mt-4"><ErrorNote error={run.error} /></div>}
      {run.data && (
        <div role="status" className="mt-5 flex flex-wrap items-center gap-3">
          <strong className="mr-2 flex items-center gap-2 text-lg"><Icon name={passed === checks.length ? "check" : "alert"} />{t(`${passed} of ${checks.length} checks behaved as expected.`, `${checks.length} में से ${passed} जाँच सही रहीं।`)}</strong>
          <Link className="btn btn-quiet text-sm" to={`/app/s/${run.data}/dossier`}>{t("See the report", "रिपोर्ट देखें")}</Link>
          <Link className="btn btn-quiet text-sm" to={`/audit/${run.data}`}>{t("Try to tamper with it", "छेड़छाड़ करके देखें")}</Link>
        </div>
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
    <article className="mx-auto max-w-6xl px-5 pb-20 pt-16">
      <h1 className="text-title">{t("Stress lab", "स्ट्रेस लैब")}</h1>
      <p className="mt-5 max-w-prose text-lead text-muted">{t("Each run creates a real record through the same API the worker app uses. Everything fed in is a synthetic fixture.", "हर बार वर्कर ऐप वाले API से एक असली रिकॉर्ड बनता है। डाला गया सारा डेटा कृत्रिम है।")}</p>
      <nav aria-label={t("Conditions", "हालात")} className="mb-10 mt-8 flex flex-wrap gap-2">{list.data?.map((s) => <a key={s.id} className="btn btn-quiet text-sm" href={`#${s.id}`}>{t(s.title.en, s.title.hi)}</a>)}</nav>
      {list.isPending && <Loading />}
      {list.isError && <ErrorNote error={list.error} onRetry={() => void list.refetch()} />}
      {list.data?.map((s) => <Runner key={s.id} scenario={s} autoStart={wanted === s.id} />)}
    </article>
  );
}
