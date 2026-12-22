import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { ErrorNote, Loading } from "../../components/states";
import { StoneStack, type StoneItem } from "../../components/StoneStack";
import { Checklist } from "../../components/worker/Checklist";
import { DangerButton } from "../../components/worker/DangerButton";
import { FactChip, FactDetails } from "../../components/worker/FactChip";
import { OfflineCapture } from "../../components/worker/OfflineCapture";
import { useOnline } from "../../components/worker/WorkerShell";
import { MicButton } from "../../components/worker/MicButton";
import { PhotoButton } from "../../components/worker/PhotoButton";
import { PromptActions } from "../../components/worker/PromptActions";
import { ReadBack } from "../../components/worker/ReadBack";
import { TypeBar } from "../../components/worker/TypeBar";
import { AskSheet, FormSheet, MenuSheet, SkipSheet, TypeSheet } from "../../components/worker/sheets";
import { ApiError, type Action } from "../../lib/api";
import { fieldSpec } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import type { Queued } from "../../lib/queue";
import { hush, speak } from "../../lib/speak";
import type { Fact, Prompt, Session, StepStatus } from "../../lib/types";
import { useRecorder } from "../../lib/useRecorder";
import { useSession } from "../../lib/useSession";

type OpenSheet = "type" | "ask" | "skip" | "form" | "menu" | { fact: string } | null;

const STEP_STONE: Record<StepStatus, StoneItem["state"]> = {
  COMPLETE: "verified", CAPTURED: "confirm", NEEDS_CONFIRMATION: "confirm", BLOCKED: "open", PENDING: "open",
};

/** While the worker fixes one item, that item replaces the normal question. */
function usePrompt(session: Session, fixing: string | null): Prompt {
  return useMemo(() => {
    const fact = session.facts.find((f) => f.field === fixing);
    if (!fact) return session.prompt;
    const step = session.pack.steps.find((s) => s.fields.some((f) => f.key === fact.field));
    const photo = fact.type === "photo";
    return {
      kind: photo ? "photo" : "ask", fields: [fact.field], options: [], step_id: step?.id ?? null,
      hint: fieldSpec(session, fact.field)?.capture_hint ?? null,
      text: photo
        ? { en: `Take the photo again: ${fact.label.en.toLowerCase()}.`, hi: `दोबारा फ़ोटो लें: ${fact.label.hi}।` }
        : { en: `Tell me the ${fact.label.en.toLowerCase()} again.`, hi: `${fact.label.hi} फिर से बताएँ।` },
    };
  }, [session, fixing]);
}

function Progress({ session }: { session: Session }) {
  const t = useText();
  const pick = usePick();
  const stones = session.steps.map((s) => ({ id: s.id, label: pick(s.title), state: STEP_STONE[s.status] }));
  const open = session.issues.length;
  return (
    <Link viewTransition className="relative grid min-h-12 w-13 shrink-0 place-items-center rounded-xl hover:bg-sunk lg:hidden" to={`/app/s/${session.id}/issues`} aria-label={t(`Progress and open items: ${open}`, `प्रगति और बाकी चीज़ें: ${open}`)}>
      <span className="w-9"><StoneStack items={stones} compact /></span>
      {open > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#9c301c] px-1 font-mono text-xs text-white">{open}</span>}
    </Link>
  );
}

function Header({ session, step, act, onMenu }: { session: Session; step: number; act: (a: Action) => void; onMenu?: () => void }) {
  const t = useText();
  const pick = usePick();
  const { lang, set } = usePrefs();
  return (
    <header className="flex items-center gap-1 px-2 pt-2 lg:gap-3 lg:pt-4">
      <Link viewTransition to="/app" className="icon-btn" aria-label={t("All jobs", "सभी काम")}><Icon name="back" /></Link>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold leading-tight">{pick(session.pack.title)}</p>
        <p className="font-mono text-xs text-muted">{step ? t(`Step ${step} of ${session.steps.length}`, `कदम ${step} / ${session.steps.length}`) : t("All steps done", "सभी कदम पूरे")}</p>
      </div>
      <DangerButton act={act} />
      {onMenu && <button className="hidden size-11 rounded-full text-sm font-semibold hover:bg-sunk min-[380px]:block" lang={lang === "en" ? "hi" : "en"} aria-label={lang === "en" ? "हिंदी" : "English"} onClick={() => set({ lang: lang === "en" ? "hi" : "en" })}>{lang === "en" ? "हि" : "EN"}</button>}
      {onMenu && <Progress session={session} />}
      {onMenu && <button className="icon-btn" onClick={onMenu} aria-label={t("Options", "विकल्प")}><Icon name="menu" /></button>}
    </header>
  );
}

function ReturnedNote({ session }: { session: Session }) {
  const t = useText();
  const note = session.comments.filter((c) => c.author === "reviewer").at(-1);
  if (session.status !== "RETURNED" || !note) return null;
  return <div className="rounded-2xl bg-amber-wash p-4"><p className="font-semibold">{t("The reviewer sent this back", "रिव्यूअर ने इसे वापस भेजा है")}</p><p>{note.text}</p></div>;
}

function Done({ session }: { session: Session }) {
  const t = useText();
  const open = session.issues.length;
  return (
    <div className="grid gap-3">
      <Link to={`/app/s/${session.id}/dossier`} className="btn btn-primary min-h-16 text-xl">{t("Check the report", "रिपोर्ट देखें")}</Link>
      {open > 0 && <Link to={`/app/s/${session.id}/issues`} className="btn btn-quiet">{t(`${open} open items`, `${open} चीज़ें बाकी`)}</Link>}
    </div>
  );
}

function AlreadySent({ session }: { session: Session }) {
  const t = useText();
  return (
    <main className="w-full max-w-2xl flex-1 px-5 py-10">
      <h1 className="text-3xl">{session.status === "SUBMITTED" ? t("Sent for review", "समीक्षा के लिए भेजा गया") : t("Filed", "फ़ाइल हो गया")}</h1>
      <p className="mt-3 text-lg text-muted">{t("This record can no longer be changed. If the reviewer sends it back, you can continue here.", "अब इस रिकॉर्ड में बदलाव नहीं हो सकता। रिव्यूअर वापस भेजे तो यहीं जारी रख सकते हैं।")}</p>
      <div className="mt-6 grid gap-3"><Link className="btn btn-primary" to={`/app/s/${session.id}/dossier`}>{t("See the report", "रिपोर्ट देखें")}</Link><Link className="btn btn-quiet" to="/app">{t("Start another job", "नया काम शुरू करें")}</Link></div>
    </main>
  );
}

/** Facts the server is deciding about right now. They show "Checking", never an assumed result. */
function fieldsUnderCheck(doing: Action | undefined, prompt: Prompt): string[] {
  if (!doing) return [];
  if (doing.kind === "photo") return [doing.field];
  return doing.kind === "confirm" ? doing.fields : doing.kind === "text" || doing.kind === "audio" ? prompt.fields : [];
}

/** The photo the dock camera should fill: this step first, then any other step. */
function nextPhoto(session: Session, step: Session["pack"]["steps"][number] | undefined): string | undefined {
  const wanted = (fields: Session["pack"]["steps"][number]["fields"]) => fields.find((f) => (f.type === "photo" || f.evidence_required === "photo") && !session.photos.some((p) => p.field === f.key && p.accepted && !p.replaced));
  return (wanted(step?.fields ?? []) ?? wanted(session.pack.steps.flatMap((s) => s.fields)))?.key;
}

function Working() {
  const t = useText();
  return <p role="status" className="shimmer grid h-14 place-items-center rounded-full px-5 font-semibold">{t("Checking…", "जाँच हो रही है…")}</p>;
}

function DockButton({ icon, onClick, children }: { icon: "question"; onClick: () => void; children: ReactNode }) {
  return <button data-tap className="grid min-h-14 justify-items-center gap-0.5 justify-self-center rounded-2xl px-2 py-1 text-xs font-semibold hover:bg-sunk" onClick={onClick}><Icon name={icon} className="size-7" />{children}</button>;
}

function DockCamera({ field, busy, act }: { field: string | undefined; busy: boolean; act: (a: Action) => void }) {
  const t = useText();
  if (!field) return <span className="justify-self-center px-2 text-center text-xs text-muted">{t("Photos done", "फ़ोटो पूरी")}</span>;
  return <PhotoButton dock label={t("Camera", "कैमरा")} disabled={busy} onPhoto={(photo) => act({ kind: "photo", field, photo })} />;
}

/** Tells screen readers when a fact's trust changes. */
function TrustNews({ facts }: { facts: Fact[] }) {
  const t = useText();
  const pick = usePick();
  const before = useRef(new Map(facts.map((f) => [f.field, f.trust])));
  const [news, setNews] = useState("");
  useEffect(() => {
    const names = { verified: t("verified", "सत्यापित"), needs_confirmation: t("needs confirmation", "पुष्टि बाकी"), unresolved: t("unresolved", "अनसुलझा") };
    const changed = facts.filter((f) => before.current.get(f.field) !== f.trust);
    before.current = new Map(facts.map((f) => [f.field, f.trust]));
    if (changed.length) setNews(changed.map((f) => `${pick(f.label)}: ${names[f.trust]}`).join(". "));
  }, [facts, pick, t]);
  return <p aria-live="polite" className="sr-only">{news}</p>;
}

function GuideView({ session, act, busy, doing, hearing, error }: { session: Session; act: (a: Action) => Promise<Session | null>; busy: boolean; doing?: Action; hearing: string; error: Error | null }) {
  const t = useText();
  const pick = usePick();
  const { lang, readAloud, voiceOnly } = usePrefs();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const fixing = params.get("fix");
  const prompt = usePrompt(session, fixing);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const speechMissing = error instanceof ApiError && error.status === 503;
  const reply = session.reply;
  const spoken = `${reply && reply.kind !== "captured" && reply.kind !== "confirmed" ? pick(reply.text) : ""} ${pick(prompt.text)}`.trim();

  const send = useCallback((action: Action) => {
    hush();
    const isAnswer = action.kind === "text" || action.kind === "audio";
    const aimed = isAnswer && fixing ? { ...action, focus: [fixing], replace: true } : action;
    act(aimed).then(() => fixing && setParams({}, { replace: true }), () => undefined);
  }, [act, fixing, setParams]);

  const recorder = useRecorder({
    onDone: useCallback((audio: Blob) => send({ kind: "audio", audio }), [send]),
    stopAfterSilence: voiceOnly ? 1800 : undefined,
  });
  const position = session.steps.findIndex((s) => s.id === prompt.step_id) + 1;
  const step = session.pack.steps[position - 1];
  const facts = step ? step.fields.map((f) => session.facts.find((x) => x.field === f.key)!) : [];
  const checking = fieldsUnderCheck(doing, prompt);
  const photoField = nextPhoto(session, step);
  const needsAnswer = prompt.kind === "confirm" || prompt.kind === "choose";
  const canSpeak = prompt.kind === "ask" || prompt.kind === "confirm" || prompt.kind === "choose";
  const { start: listen } = recorder;
  const handsFree = voiceOnly && canSpeak && !speechMissing;

  useEffect(() => {
    let current = true;
    const reading = readAloud || voiceOnly ? speak(spoken, lang) : Promise.resolve();
    void reading.then(() => { if (current && handsFree) void listen(); });
    return () => { current = false; hush(); };
  }, [spoken, lang, readAloud, voiceOnly, handsFree, listen, session.updated_at]);

  const openFact = typeof sheet === "object" && sheet ? session.facts.find((f) => f.field === sheet.fact) : undefined;
  const fix = (fact: Fact) => { setSheet(null); setParams({ fix: fact.field }); };

  return (
    <>
      <Header session={session} step={position} act={send} onMenu={() => setSheet("menu")} />
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:content-start lg:items-start lg:gap-10">
      <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-4 lg:pt-10">
        <ReturnedNote session={session} />
        {reply && <p role="status" className={reply.kind === "captured" || reply.kind === "confirmed" ? "rounded-xl bg-ok-wash px-4 py-2 text-ok-ink" : "rounded-2xl border border-amber bg-amber-wash p-4 text-lg font-semibold"}>{pick(reply.text)}</p>}
        {error && !speechMissing && <ErrorNote error={error} />}
        {speechMissing && <p role="alert" className="rounded-2xl bg-amber-wash p-4 text-lg">{t("Speech recognition is not set up here. Please type instead.", "यहाँ आवाज़ पहचान चालू नहीं है। कृपया टाइप करें।")}</p>}

        {!needsAnswer && (
          <div>
            <h1 className={`leading-tight ${pick(prompt.text).length > 60 ? "text-2xl lg:text-4xl" : "text-3xl lg:text-5xl"}`}>{pick(prompt.text)}</h1>
            {prompt.hint && <p className="mt-2 text-muted">{pick(prompt.hint)}</p>}
          </div>
        )}
        <button className="-my-3 -ml-2 inline-flex min-h-12 items-center gap-2 self-start rounded-full px-2 pr-4 text-muted hover:bg-sunk" onClick={() => void speak(spoken, lang)}><Icon name="speaker" />{t("Hear it", "सुनें")}</button>

        {!needsAnswer && <PromptActions session={session} prompt={prompt} busy={busy} act={send} />}
        {prompt.kind === "done" && <Done session={session} />}
        {hearing && <p aria-live="polite" className="rounded-2xl border border-line bg-surface p-4 text-xl">“{hearing}”</p>}

        {facts.length > 0 && <div className="grid gap-2">{facts.map((f) => <FactChip key={f.field} fact={f} checking={checking.includes(f.field)} onOpen={() => setSheet({ fact: f.field })} />)}</div>}
        {fixing && <button className="btn btn-quiet" onClick={() => setParams({})}>{t("Keep it as it was", "जैसा था वैसा रहने दें")}</button>}
        <TrustNews facts={session.facts} />
      </main>

      {needsAnswer ? (
        <ReadBack session={session} prompt={prompt} busy={busy} act={send}>
          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center">
            <button className="btn btn-ghost justify-self-start px-3!" onClick={() => setSheet("type")} disabled={busy || recorder.recording}><Icon name="keyboard" />{t("Type", "टाइप करें")}</button>
            {busy ? <Working /> : <MicButton recorder={recorder} small />}
            <button className="btn btn-ghost justify-self-end px-3! text-sm" onClick={() => setSheet("ask")}>{t("Ask the expert", "विशेषज्ञ से पूछें")}</button>
          </div>
        </ReadBack>
      ) : (
        <footer className="glass sticky bottom-0 z-20 rounded-t-3xl px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3 lg:static lg:rounded-3xl lg:p-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <DockCamera field={photoField} busy={busy} act={send} />
            {busy ? <Working /> : canSpeak ? <MicButton recorder={recorder} /> : <span className="h-12" />}
            <DockButton icon="question" onClick={() => setSheet("ask")}>{t("Ask the expert", "विशेषज्ञ से पूछें")}</DockButton>
          </div>
          {canSpeak && <TypeBar disabled={busy || recorder.recording} onSend={(text) => send({ kind: "text", text })} />}
          <div className="flex justify-center gap-2 lg:mt-2">
            {canSpeak && <button className="btn btn-ghost px-4! text-sm lg:hidden" onClick={() => setSheet("type")} disabled={busy || recorder.recording}><Icon name="keyboard" className="size-5" />{t("Type", "टाइप करें")}</button>}
            {(prompt.kind === "ask" || prompt.kind === "photo") && <button className="btn btn-ghost px-4! text-sm" onClick={() => setSheet("skip")}>{t("I can't get this", "यह नहीं मिल सकता")}</button>}
          </div>
        </footer>
      )}
      </div>
      <Checklist session={session} current={prompt.step_id} onOpen={(field) => setSheet({ fact: field })} />
      </div>

      {sheet === "type" && <TypeSheet title={pick(prompt.text)} onClose={() => setSheet(null)} onSend={(text) => { send({ kind: "text", text }); setSheet(null); }} />}
      {sheet === "ask" && <AskSheet session={session} onClose={() => setSheet(null)} act={send} />}
      {sheet === "skip" && <SkipSheet session={session} fields={prompt.fields} onClose={() => setSheet(null)} act={send} />}
      {sheet === "form" && <FormSheet session={session} onClose={() => setSheet(null)} act={send} />}
      {sheet === "menu" && <MenuSheet session={session} onClose={() => setSheet(null)} onForm={() => setSheet("form")} />}
      {openFact && (
        <Sheet title={pick(openFact.label)} onClose={() => setSheet(null)}>
          <FactDetails session={session} fact={openFact} spec={fieldSpec(session, openFact.field)} />
          <div className="mt-6 grid gap-3">
            <button className="btn btn-primary" onClick={() => fix(openFact)}>{openFact.value === null ? t("Add it now", "अभी जोड़ें") : t("Change it", "इसे बदलें")}</button>
            {openFact.type !== "photo" && fieldSpec(session, openFact.field)?.evidence_required === "photo" && (
              <PhotoButton label={t("Take photo", "फ़ोटो लें")} onPhoto={(photo) => { setSheet(null); send({ kind: "photo", field: openFact.field, photo }); }} />
            )}
            <button className="btn btn-quiet" onClick={() => navigate(`/app/s/${session.id}/issues`)}>{t("See all open items", "सभी बाकी चीज़ें देखें")}</button>
          </div>
        </Sheet>
      )}
    </>
  );
}

function Offline({ session, waiting, act }: { session: Session; waiting: Queued[]; act: (a: Action) => Promise<Session | null> }) {
  const send = useCallback((a: Action) => void act(a).catch(() => undefined), [act]);
  const done = session.steps.filter((s) => s.status === "COMPLETE").length;
  return <><Header session={session} step={Math.min(done + 1, session.steps.length)} act={send} /><main className="w-full max-w-2xl flex-1 px-5 pb-10 pt-4"><OfflineCapture session={session} waiting={waiting} act={send} /></main></>;
}

export default function Guide() {
  const { id = "" } = useParams();
  const { query, session, act, busy, doing, hearing, error, waiting } = useSession(id);
  const online = useOnline();
  if (query.isPending) return <Loading />;
  if (!session) return <main className="p-5"><ErrorNote error={query.error} onRetry={() => void query.refetch()} /></main>;
  if (session.status === "SUBMITTED" || session.status === "ACCEPTED_FOR_RECORD") return <AlreadySent session={session} />;
  if (!online || waiting.length) return <Offline session={session} waiting={waiting} act={act} />;
  return <GuideView session={session} act={act} busy={busy} doing={doing} hearing={hearing} error={error} />;
}
