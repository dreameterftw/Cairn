import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PasscodeForm } from "../../components/ConsoleShell";
import { Sheet } from "../../components/Sheet";
import { ErrorNote, Loading } from "../../components/states";
import { api } from "../../lib/api";
import { usePick, useText } from "../../lib/prefs";
import { needsPasscode, review } from "../../lib/review";
import { studio, type PackProblem, type PackReport } from "../../lib/studio";
import type { Pack } from "../../lib/types";

const DRAFT_KEY = "cairn-studio";
const EXAMPLE = "Site details:\n- Site name\n- Inspection date\nReadings:\n- Length (m)\n- Oil temperature (°C)\n- Machine type (diesel/electric)\n- Is the guard fitted?\n- Photo of the panel\n- Remarks (optional)";

function Problems({ problems }: { problems: PackProblem[] }) {
  const t = useText();
  if (!problems.length) return <p>{t("No problems found.", "कोई दिक्कत नहीं मिली।")}</p>;
  return (
    <ul className="space-y-2">{problems.map((p, i) => (
      <li key={i} className={p.level === "error" ? "text-alert" : ""}><strong>{p.level === "error" ? t("Fix: ", "ठीक करें: ") : t("Consider: ", "सुझाव: ")}</strong><span className="font-mono text-sm">{p.where}</span> {p.message}</li>
    ))}</ul>
  );
}

function FlowPreview({ pack }: { pack: Pack }) {
  const t = useText();
  const pick = usePick();
  const kinds = { number: t("number", "संख्या"), text: t("text", "शब्द"), enum: t("choice", "विकल्प"), bool: t("yes or no", "हाँ या नहीं"), date: t("date", "तारीख़"), photo: t("photo", "फ़ोटो") };
  return (
    <ol className="space-y-5">{pack.steps.map((s, i) => (
      <li key={s.id}><h3 className="text-lg">{i + 1}. {pick(s.title)}</h3><p className="text-muted">“{pick(s.prompts)}”</p>
        <ul className="mt-1 flex flex-wrap gap-2">{s.fields.map((f) => <li key={f.key} className="rounded-full bg-sunk px-3 py-1 text-sm">{pick(f.label)}, {kinds[f.type]}{f.unit && ` (${f.unit})`}{!f.required && `, ${t("optional", "वैकल्पिक")}`}</li>)}</ul></li>
    ))}</ol>
  );
}

function Rehearse({ source }: { source: string }) {
  const t = useText();
  const pick = usePick();
  const [lines, setLines] = useState("");
  const run = useMutation({ mutationFn: () => studio.rehearse(source, lines.split("\n").filter((l) => l.trim())) });
  return (
    <div>
      <label className="block"><span className="text-muted">{t("One sentence per line, the way a worker would say it. Nothing is saved.", "हर लाइन में एक वाक्य, जैसे वर्कर बोलेगा। कुछ सहेजा नहीं जाता।")}</span>
        <textarea className="field mt-2" rows={4} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={"length dhai meter\nis it safe to start?"} /></label>
      <button className="btn btn-dark mt-3" disabled={!lines.trim() || run.isPending} onClick={() => run.mutate()}>{t("Try these sentences", "ये वाक्य आज़माएँ")}</button>
      {run.isError && <div className="mt-3"><ErrorNote error={run.error} /></div>}
      {run.data && (
        <div className="mt-4 space-y-3">
          {run.data.lines.map((l, i) => (
            <div key={i} className="border-l-4 border-line pl-4"><p>“{l.text}”</p>
              {l.readings.map((r) => <p key={r.field} className="font-semibold">{pick(r.label)}: {pick(r.display)}</p>)}
              {l.questions.map((q) => <p key={q.field} className="text-amber-ink">{t(`Would ask again about ${q.field}`, `${q.field} के बारे में फिर पूछेगा`)}</p>)}
              {l.refused && <p className="text-amber-ink">{t(`Refused, sent to: ${l.refused.escalate_to}`, `मना किया, भेजा: ${l.refused.escalate_to}`)}</p>}
              {!l.readings.length && !l.questions.length && !l.refused && <p className="text-muted">{t("Nothing recognised. Consider adding synonyms.", "कुछ नहीं पहचाना। और शब्द जोड़ें।")}</p>}
            </div>
          ))}
          {run.data.broken_rules.map((r) => <p key={r.en} className="text-alert">{pick(r)}</p>)}
          {run.data.missing.length > 0 && <p className="text-muted">{t("Still missing: ", "अभी बाकी: ")}{run.data.missing.map(pick).join(", ")}</p>}
        </div>
      )}
    </div>
  );
}

function DraftSheet({ onClose, onDraft }: { onClose: () => void; onDraft: (source: string) => void }) {
  const t = useText();
  const [title, setTitle] = useState("");
  const [checklist, setChecklist] = useState("");
  const draft = useMutation({ mutationFn: () => studio.draft(checklist, title), onSuccess: (r) => { onDraft(r.source); onClose(); } });
  return (
    <Sheet title={t("Start from a checklist", "चेकलिस्ट से शुरू करें")} onClose={onClose}>
      <p>{t("Paste one item per line, or CSV with a label column. End a line with a colon to start a new step. You get a draft to edit, with no limits or rules made up.", "हर लाइन में एक चीज़ लिखें, या label कॉलम वाली CSV। नया कदम शुरू करने के लिए लाइन के अंत में : लगाएँ। एक ड्राफ़्ट मिलेगा, जिसमें कोई सीमा या नियम ख़ुद से नहीं जोड़ा जाता।")}</p>
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); draft.mutate(); }}>
        <label className="block"><span className="font-semibold">{t("Task name", "काम का नाम")}</span><input className="field mt-1" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block"><span className="font-semibold">{t("Checklist", "चेकलिस्ट")}</span><textarea className="field mt-1 font-mono text-sm" rows={9} value={checklist} onChange={(e) => setChecklist(e.target.value)} placeholder={EXAMPLE} /></label>
        {draft.isError && <ErrorNote error={draft.error} />}
        <div className="flex gap-3"><button className="btn btn-primary flex-1" disabled={!title.trim() || !checklist.trim() || draft.isPending}>{t("Make a draft pack", "ड्राफ़्ट पैक बनाएँ")}</button>
          <button type="button" className="btn btn-quiet" onClick={() => { setTitle("Generator visit"); setChecklist(EXAMPLE); }}>{t("Use example", "उदाहरण लें")}</button></div>
      </form>
    </Sheet>
  );
}

function download(source: string, name: string) {
  const url = URL.createObjectURL(new Blob([source], { type: "text/yaml" }));
  Object.assign(document.createElement("a"), { href: url, download: `${name}.yaml` }).click();
  URL.revokeObjectURL(url);
}

export default function Studio() {
  const t = useText();
  const pick = usePick();
  const queries = useQueryClient();
  const packs = useQuery({ queryKey: ["packs"], queryFn: api.packs });
  const [source, setSource] = useState(() => localStorage.getItem(DRAFT_KEY) ?? "");
  const [drafting, setDrafting] = useState(false);
  const settled = useDeferredValue(source);
  const check = useQuery({ queryKey: ["validate", settled], queryFn: () => studio.validate(settled), enabled: !!settled.trim(), placeholderData: (previous) => previous });
  const publish = useMutation({ mutationFn: () => review.importPack<PackReport>(source), onSuccess: () => queries.invalidateQueries({ queryKey: ["packs"] }) });
  const edit = (next: string) => { setSource(next); publish.reset(); };
  useEffect(() => { localStorage.setItem(DRAFT_KEY, source); }, [source]);
  if (needsPasscode(publish.error)) return <PasscodeForm />;
  const pack = check.data?.pack ?? null;
  return (
    <>
      <h1 className="text-4xl">{t("Pack Studio", "पैक स्टूडियो")}</h1>
      <p className="mt-1 max-w-prose text-muted">{t("A task pack tells Cairn what to ask, what to check and what to refuse. Load a new task here without changing any code.", "टास्क पैक बताता है कि क्या पूछना है, क्या जाँचना है और किस बात से मना करना है। कोड बदले बिना नया काम यहाँ जोड़ें।")}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" onClick={() => setDrafting(true)}>{t("Start from a checklist", "चेकलिस्ट से शुरू करें")}</button>
        <select className="field w-auto!" aria-label={t("Open an existing pack", "मौजूदा पैक खोलें")} value="" onChange={(e) => void studio.source(e.target.value).then((r) => edit(r.source))}>
          <option value="" disabled>{t("Open an existing pack", "मौजूदा पैक खोलें")}</option>
          {packs.data?.map((p) => <option key={p.id} value={p.id}>{pick(p.title)}</option>)}
        </select>
        <label className="btn btn-quiet cursor-pointer has-focus-visible:outline-3">{t("Open a file", "फ़ाइल खोलें")}<input type="file" accept=".yaml,.yml,text/yaml" className="sr-only" onChange={(e) => void e.target.files?.[0]?.text().then(edit)} /></label>
        <button className="btn btn-quiet" disabled={!source} onClick={() => download(source, pack?.id ?? "pack")}>{t("Download", "डाउनलोड")}</button>
      </div>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-2">
        <div>
          <label className="block"><span className="font-semibold">{t("Pack file (YAML)", "पैक फ़ाइल (YAML)")}</span>
            <textarea className="field mt-2 h-[70dvh] whitespace-pre font-mono text-sm leading-relaxed" wrap="off" spellCheck={false} value={source} onChange={(e) => edit(e.target.value)} /></label>
        </div>
        <div className="space-y-6">
          <section className="panel">
            <h2 className="mb-3 text-xl">{t("Check", "जाँच")}</h2>
            {!source.trim() ? <p className="text-muted">{t("Start from a checklist or open a pack.", "चेकलिस्ट से शुरू करें या पैक खोलें।")}</p> : check.data ? <Problems problems={check.data.problems} /> : check.isError ? <ErrorNote error={check.error} /> : <Loading />}
            {pack && <button className="btn btn-primary mt-4" disabled={publish.isPending} onClick={() => publish.mutate()}>{t("Make it available to workers", "वर्कर के लिए चालू करें")}</button>}
            {publish.isError && <div className="mt-3"><ErrorNote error={publish.error} /></div>}
            {publish.data?.pack && <p role="status" className="mt-3 font-semibold">{t("Ready. ", "तैयार है। ")}<Link to="/app">{t("Open the worker app", "वर्कर ऐप खोलें")}</Link></p>}
          </section>
          {pack && <section className="panel"><h2 className="mb-3 text-xl">{t("Try it", "आज़माएँ")}</h2><Rehearse source={source} /></section>}
          {pack && <section className="panel"><h2 className="mb-3 text-xl">{t("What the worker will be asked", "वर्कर से क्या पूछा जाएगा")}</h2><FlowPreview pack={pack} /></section>}
        </div>
      </div>
      {drafting && <DraftSheet onClose={() => setDrafting(false)} onDraft={edit} />}
    </>
  );
}
