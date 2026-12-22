import { useState, type ReactNode } from "react";
import { AuditChain } from "../../components/AuditChain";
import { BentoCard } from "../../components/BentoCard";
import { DataTable } from "../../components/DataTable";
import { EvidenceChip } from "../../components/EvidenceChip";
import { Icon } from "../../components/Icon";
import { MotionRoot } from "../../components/MotionRoot";
import { RecordStatus } from "../../components/RecordStatus";
import { Sheet } from "../../components/Sheet";
import { Empty, ErrorNote, Skeleton } from "../../components/states";
import { StoneStack, type StoneState } from "../../components/StoneStack";
import { Toaster } from "../../components/Toaster";
import { Tooltip } from "../../components/Tooltip";
import { TrustBadge, type TrustState } from "../../components/TrustBadge";
import { TrustStrip } from "../../components/TrustStrip";
import { UrgentTag } from "../../components/UrgentTag";
import { CameraViewfinder } from "../../components/worker/CameraViewfinder";
import { FactChip } from "../../components/worker/FactChip";
import { IssueCard } from "../../components/worker/IssueCard";
import { MicButton } from "../../components/worker/MicButton";
import { useEventNames } from "../../lib/events";
import { usePick, useText } from "../../lib/prefs";
import { useToasts } from "../../lib/toast";
import { TRACE, type useRecorder } from "../../lib/useRecorder";
import { BROKEN, EVENTS, FACTS, INTACT, ISSUES } from "./samples";

type Recorder = ReturnType<typeof useRecorder>;
const quiet: Recorder = { recording: false, trace: [], noisy: false, problem: null, start: () => Promise.resolve(), stop: () => undefined };
const wave = Array.from({ length: TRACE }, (_, i) => Math.abs(Math.sin(i / 2.2)) * 0.8);
const TRUST: TrustState[] = ["verified", "needs_confirmation", "unresolved", "checking"];
const COLOURS = ["ground", "surface", "sunk", "line", "ink", "muted", "amber", "ok", "vermilion"];
const nothing = () => undefined;

function Part({ name, children }: { name: string; children: ReactNode }) {
  return <section className="border-t border-line pt-4"><h3 className="mb-3 font-mono text-sm">{name}</h3><div className="flex flex-wrap items-start gap-3">{children}</div></section>;
}

function Buttons() {
  return (
    <Part name="Button">
      {["btn-primary", "btn-quiet", "btn-ghost", "btn-dark", "btn-danger"].map((b) => <button key={b} className={`btn ${b}`}>{b.slice(4)}</button>)}
      <button className="btn btn-primary" disabled>disabled</button>
      <button className="btn btn-primary" disabled aria-busy><Icon name="dots" className="size-5 animate-pulse" />loading</button>
    </Part>
  );
}

function Stones() {
  const [state, setState] = useState<StoneState>("open");
  const next = { open: "confirm", confirm: "verified", verified: "open" } as const;
  return (
    <Part name="StoneStack (tap to change the top stone)">
      <button className="w-64" onClick={() => setState(next[state])}><StoneStack items={[{ id: "a", label: "Photo", state: "verified" }, { id: "b", label: "Length", detail: "12 m", state: "verified" }, { id: "c", label: "Crew", state }]} /></button>
      <div className="w-14"><StoneStack compact items={(["verified", "confirm", "open"] as const).map((s) => ({ id: s, label: s, state: s }))} /></div>
    </Part>
  );
}

function Morph() {
  const [at, setAt] = useState(0);
  return (
    <Part name="TrustBadge, RecordStatus, UrgentTag">
      {TRUST.map((x) => <TrustBadge key={x} trust={x} />)}
      <button className="btn btn-quiet" onClick={() => setAt((at + 1) % TRUST.length)}><TrustBadge trust={TRUST[at]} /> change</button>
      {(["complete", "incomplete", "inconsistent", "needs_expert_review"] as const).map((s) => <RecordStatus key={s} status={s} />)}<UrgentTag />
    </Part>
  );
}

function Chain() {
  const names = useEventNames();
  const [run, setRun] = useState({ n: 0, bad: false });
  return (
    <Part name="AuditChain">
      <div className="w-full"><AuditChain events={EVENTS} names={names} run={run.n} report={run.n ? (run.bad ? BROKEN : INTACT) : undefined} /></div>
      <button className="btn btn-primary" onClick={() => setRun({ n: run.n + 1, bad: false })}>Verify</button>
      <button className="btn btn-quiet" onClick={() => setRun({ n: run.n + 1, bad: true })}>Verify a tampered copy</button>
    </Part>
  );
}

function Surfaces() {
  const show = useToasts((s) => s.show);
  const [open, setOpen] = useState<"sheet" | "camera" | null>(null);
  return (
    <Part name="Sheet, CameraViewfinder, Toast, Tooltip">
      <button className="btn btn-quiet" onClick={() => setOpen("sheet")}>Open a sheet</button>
      <button className="btn btn-quiet" onClick={() => setOpen("camera")}>Open the camera check</button>
      <button className="btn btn-quiet" onClick={() => show("Moved to the end", () => show("Undone"))}>Show a toast</button>
      <Tooltip text="15 and 50 sound alike in Hindi"><span className="btn btn-ghost">Tooltip</span></Tooltip>
      {open === "sheet" && <Sheet title="Sheet" onClose={() => setOpen(null)}><p>Content goes here.</p></Sheet>}
      {open === "camera" && <CameraViewfinder onClose={() => setOpen(null)} onPhoto={nothing} />}
    </Part>
  );
}

function Everything() {
  const t = useText();
  const pick = usePick();
  return (
    <div className="space-y-8">
      <Part name="Colour">{COLOURS.map((c) => <div key={c} className="w-20 text-xs"><span className="block h-12 rounded-xl border border-line" style={{ background: `var(--${c})` }} />{c}</div>)}</Part>
      <Part name="Type">
        <p className="display w-full text-title">Prove every step. हर कदम का सबूत</p>
        <p className="w-full text-xl">Inter with Noto Sans Devanagari. “ढाई मीटर” यानी 2.5 मी।</p>
        <p className="accession">IBM Plex Mono 3f9a1c7be20d, 0:04, 12 m</p>
      </Part>
      <Buttons />
      <Morph />
      <Stones />
      <Part name="FactCard and EvidenceChip"><div className="grid w-full gap-2">{FACTS.map((f) => <FactChip key={f.field} fact={f} onOpen={nothing} />)}<FactChip fact={FACTS[0]} checking onOpen={nothing} /></div>
        {(["audio", "text", "form", "ocr", "photo"] as const).map((type) => <EvidenceChip key={type} evidence={{ ...FACTS[0].evidence[0], type, t_start: type === "audio" ? 4 : null }} />)}</Part>
      <Part name="IssueCard (swipe right to fix, left for later)"><ul className="w-full space-y-3">{ISSUES.map((i) => <IssueCard key={i.id} issue={i} onFix={nothing} onLater={nothing}><button className="btn btn-primary w-full">{pick(i.fix.label)}</button></IssueCard>)}</ul></Part>
      <Part name="MicButton: ready, listening, too noisy, blocked"><div className="flex flex-wrap items-start gap-8"><MicButton recorder={quiet} /><MicButton recorder={{ ...quiet, recording: true, trace: wave }} /><MicButton recorder={{ ...quiet, recording: true, noisy: true, trace: wave }} /><div className="w-44"><MicButton recorder={{ ...quiet, problem: "denied" }} disabled /></div></div></Part>
      <Part name="AuthorityRefusalCard"><p className="rounded-2xl border border-amber bg-amber-wash p-4 text-lg font-semibold">{t("I can't decide that. I have sent it to the site engineer with what you recorded.", "यह फ़ैसला मैं नहीं कर सकता। आपके रिकॉर्ड के साथ साइट इंजीनियर को भेज दिया है।")}</p></Part>
      <Chain />
      <Part name="BentoCard"><div className="grid w-full grid-cols-2 gap-3"><BentoCard label="Waiting" value={6} /><BentoCard label="Urgent" value={1} tone="alert" /><BentoCard label="Time" value={12.5} unit="min" tone="amber" /><BentoCard label="Not measured" value={null} /></div></Part>
      <Part name="DataTable and TrustStrip"><DataTable caption="Example" id={(f) => f.field} onOpen={nothing} rows={FACTS} columns={[{ key: "l", title: "Fact", cell: (f) => f.label.en, sort: (f) => f.label.en }, { key: "t", title: "Trust", cell: (f) => <TrustBadge trust={f.trust} />, sort: (f) => f.trust }, { key: "s", title: "Strip", cell: () => <TrustStrip trust={{ verified: 5, needs_confirmation: 1, unresolved: 2 }} /> }]} /></Part>
      <Surfaces />
      <Part name="Field"><input className="field" aria-label="Example field" placeholder="Type here" /></Part>
      <Part name="Skeleton, Empty, Error"><div className="w-full space-y-3"><Skeleton rows={2} className="h-12" /><Empty title="Nothing here">What to do next goes here.</Empty><ErrorNote error="No connection to the server" onRetry={nothing} /></div></Part>
    </div>
  );
}

/** Living style guide: every shared component, in light and dark side by side. */
export default function Design() {
  return (
    <article className="px-5 pb-24 pt-16">
      <h1 className="text-title">Style guide</h1>
      <p className="mt-3 max-w-prose text-muted">Every shared part of Cairn with made-up data. Animations become instant when your device asks for less motion.</p>
      <div className="mt-10 grid grid-cols-1 gap-4 xl:grid-cols-2">
        {["light", "dark"].map((mode) => <section key={mode} aria-label={mode} className={`${mode} min-w-0 overflow-x-clip rounded-2xl border border-line bg-ground p-5 text-ink`}><h2 className="mb-5 text-4xl">{mode === "light" ? "Light" : "Dark"}</h2><MotionRoot><Everything /></MotionRoot></section>)}
      </div>
      <Toaster />
    </article>
  );
}
