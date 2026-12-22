import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnswerTicket } from "../../components/AnswerTicket";
import { PasscodeForm } from "../../components/ConsoleShell";
import { Dossier } from "../../components/Dossier";
import { EvidenceThread } from "../../components/EvidenceThread";
import { EvidenceViewer } from "../../components/EvidenceViewer";
import { Icon } from "../../components/Icon";
import { RecordStatus } from "../../components/RecordStatus";
import { Splitter } from "../../components/Splitter";
import { ErrorNote, Loading } from "../../components/states";
import { TrustBadge } from "../../components/TrustBadge";
import { api } from "../../lib/api";
import { fieldSpec, when } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import { needsPasscode, review, usePasscode, type Decision } from "../../lib/review";
import { useToasts } from "../../lib/toast";
import type { Fact, Session } from "../../lib/types";

const URGENCY = { unresolved: 0, needs_confirmation: 1, verified: 2 };

/** Short enough to feel instant, long enough not to flicker while the mouse passes over. */
const HOVER_MS = 140;

function FactTable({ facts, chosen, marked, canMark, onChoose, onMark, onHover }: {
  facts: Fact[]; chosen: string; marked: string[]; canMark: boolean; onChoose: (f: string) => void; onMark: (f: string) => void; onHover: (f: string | undefined) => void;
}) {
  const t = useText();
  const pick = usePick();
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (field: string | undefined) => { clearTimeout(soon.current); soon.current = setTimeout(() => onHover(field), HOVER_MS); };
  return (
    <ul className="divide-y divide-line" onPointerLeave={() => hover(undefined)}>
      {facts.map((f) => (
        <li key={f.field} data-fact={f.field} onPointerEnter={(e) => { if (e.pointerType === "mouse") hover(f.field); }} className={`flex items-center gap-3 rounded-xl px-2 ${chosen === f.field ? "bg-sunk" : "hover:bg-surface"}`}>
          {canMark && <input type="checkbox" className="size-5 shrink-0 accent-[var(--amber-ink)]" checked={marked.includes(f.field)} onChange={() => onMark(f.field)} aria-label={t(`Send back: ${f.label.en}`, `वापस भेजें: ${f.label.hi}`)} />}
          <button className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-left" aria-current={chosen === f.field} onFocus={() => onChoose(f.field)} onClick={() => onChoose(f.field)}>
            <span><span className="block text-sm text-muted">{pick(f.label)}{f.changed_since_return && <strong className="text-amber-ink"> {t("changed", "बदला")}</strong>}</span><span className="font-semibold">{f.display ? pick(f.display) : t("Not recorded", "दर्ज नहीं")}</span></span>
            <TrustBadge trust={f.trust} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Stays at the bottom while the reviewer reads. R jumps to the note, A to the accept button. */
function DecisionBar({ session, marked, busy, error, note, accept, decide }: { session: Session; marked: string[]; busy: boolean; error: Error | null; note: RefObject<HTMLTextAreaElement | null>; accept: RefObject<HTMLButtonElement | null>; decide: (d: Decision) => void }) {
  const t = useText();
  const [text, setText] = useState("");
  const send = (action: Decision["action"]) => decide({ action, note: text, fields: marked });
  if (session.status !== "SUBMITTED") {
    const state = { IN_PROGRESS: t("The worker has not sent this yet.", "वर्कर ने इसे अभी नहीं भेजा है।"), RETURNED: t("Sent back. Waiting for the worker.", "वापस भेजा गया। वर्कर का इंतज़ार है।"), ACCEPTED_FOR_RECORD: t("Filed for the record.", "रिकॉर्ड में फ़ाइल हुआ।"), SUBMITTED: "" }[session.status];
    return <div className="glass sticky bottom-3 z-20 mt-6 rounded-2xl px-5 py-3"><p className="font-semibold">{state}</p>{session.decision_note && <p className="text-muted">{session.decision_note}</p>}</div>;
  }
  return (
    <section aria-label={t("Your decision", "आपका फ़ैसला")} className="glass z-20 mt-6 rounded-2xl p-3 shadow-soft lg:sticky lg:bottom-3">
      {error && <div className="mb-3"><ErrorNote error={error} /></div>}
      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-56 flex-1"><span className="sr-only">{t("Note", "टिप्पणी")}</span><textarea ref={note} className="field resize-none" rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Note: what should the worker fix?", "टिप्पणी: वर्कर क्या ठीक करे?")} /></label>
        <button className="btn btn-ghost px-4!" disabled={busy || !text.trim()} onClick={() => { send("comment"); setText(""); }}>{t("Only add a comment", "सिर्फ़ टिप्पणी जोड़ें")}</button>
        <button className="btn btn-quiet" disabled={busy || !text.trim()} onClick={() => send("return")}>{marked.length ? t(`Return ${marked.length} marked items`, `चुनी हुई ${marked.length} चीज़ें वापस भेजें`) : t("Return to worker", "वर्कर को वापस भेजें")}</button>
        <button ref={accept} className="btn btn-primary" disabled={busy} onClick={() => send("accept")}>{t("Accept for record", "रिकॉर्ड के लिए स्वीकारें")}</button>
      </div>
      <p className="mt-2 px-1 text-sm">{t("Complete enough to file. Not a safety approval.", "फ़ाइल करने लायक पूरा। सुरक्षा की मंज़ूरी नहीं।")}</p>
    </section>
  );
}

function RecordView({ session }: { session: Session }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const queries = useQueryClient();
  const facts = [...session.facts].sort((a, b) => URGENCY[a.trust] - URGENCY[b.trust]);
  const [chosen, setChosen] = useState(facts[0].field);
  const [hovered, setHovered] = useState<string>();
  const [marked, setMarked] = useState<string[]>([]);
  const [width, setWidth] = useState(360);
  const panes = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const accept = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const show = useToasts((x) => x.show);
  const decision = useMutation({
    mutationFn: (d: Decision) => review.decide(session.id, d),
    onSuccess: (next, d) => { if (d.action === "accept") show(t("Filed for the record", "रिकॉर्ड में फ़ाइल हुआ")); queries.setQueryData(["session", session.id], next); void queries.invalidateQueries({ queryKey: ["queue"] }); },
  });
  const fact = session.facts.find((f) => f.field === (hovered ?? chosen))!;
  const mark = (f: string) => setMarked((m) => (m.includes(f) ? m.filter((x) => x !== f) : [...m, f]));

  useEffect(() => {
    const move = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, audio, dialog") || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") void navigate("/review", { viewTransition: true });
      const jump = { a: accept, r: note }[e.key]?.current;
      if (jump) { e.preventDefault(); jump.focus(); }
      if (e.key !== "j" && e.key !== "k") return;
      setChosen((now) => {
        const at = facts.findIndex((f) => f.field === now) + (e.key === "j" ? 1 : -1);
        return facts[Math.max(0, Math.min(facts.length - 1, at))].field;
      });
    };
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  });
  if (needsPasscode(decision.error)) return <PasscodeForm />;

  return (
    <>
      <div className="print:hidden">
        <Link viewTransition to="/review" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 pr-4 text-sm no-underline hover:bg-sunk"><Icon name="back" className="size-5" />{t("Records", "रिकॉर्ड")}</Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl" style={{ viewTransitionName: "record-title" }}>{pick(session.pack.title)}</h1>
            <p className="text-muted">{when(session.created_at, lang)}{session.synthetic && ` · ${t("synthetic demo", "कृत्रिम डेमो")}`}</p>
            <p className="accession">{t("Accession no.", "प्रविष्टि संख्या")} {session.audit_head.slice(0, 16)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <RecordStatus status={session.record_status} />
            <Link viewTransition className="btn btn-quiet" to={`/audit/${session.id}`}>{t("Audit trail", "ऑडिट ट्रेल")}</Link>
            <a className="btn btn-quiet" href={api.proofUrl(session.id)} download>{t("Download proof file", "सबूत फ़ाइल डाउनलोड करें")}</a>
            <button className="btn btn-quiet" onClick={() => window.print()}>{t("Print report", "रिपोर्ट प्रिंट करें")}</button>
          </div>
        </div>
        <div ref={panes} className="relative mt-6 grid items-start gap-y-8 lg:grid-cols-[var(--list)_auto_minmax(0,1fr)]" style={{ "--list": `${width}px` } as React.CSSProperties}>
          <section>
            <h2 className="text-xl">{t("Facts", "तथ्य")}</h2>
            <p className="mb-2 text-sm text-muted">{session.status === "SUBMITTED" ? t("Tick the ones to send back. J and K move, A and R jump to the decision.", "जो वापस भेजने हैं उन्हें चुनें। J और K से चलें, A और R से फ़ैसले पर जाएँ।") : t("J and K move through the list.", "J और K से सूची में चलें।")}</p>
            <FactTable facts={facts} chosen={chosen} marked={marked} canMark={session.status === "SUBMITTED"} onChoose={setChosen} onMark={mark} onHover={setHovered} />
          </section>
          <Splitter width={width} onWidth={setWidth} />
          <div className="min-w-0 space-y-6">
          <EvidenceViewer session={session} fact={fact} spec={fieldSpec(session, fact.field)} />
          <aside className="grid items-start gap-4 xl:grid-cols-2">
            {session.tickets.map((x) => (
              <div key={x.id} className={`panel ${x.status === "open" ? "bg-amber-wash!" : ""}`}>
                <p className="text-sm">{x.status === "open" ? t(`Question for: ${x.escalate_to}`, `सवाल: ${x.escalate_to}`) : t("Answered", "जवाब मिला")}</p>
                <p className="text-lg font-semibold">“{x.question}”</p>
                {x.status === "open" ? <AnswerTicket ticket={x} busy={decision.isPending} onAnswer={(note, answered_by) => decision.mutate({ action: "resolve_escalation", ticket_id: x.id, note, answered_by })} /> : <p className="mt-1">{x.answered_by}: {x.answer}</p>}
              </div>
            ))}
            {session.issues.length > 0 && <div className="panel"><h2 className="text-xl">{t("Open items", "बाकी चीज़ें")}</h2><ul className="mt-2 space-y-2">{session.issues.map((i) => <li key={i.id}>{i.field ? <button className="text-left underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => setChosen(i.field!)}>{pick(i.message)}</button> : pick(i.message)}</li>)}</ul></div>}
            {session.comments.length > 0 && <div className="panel"><h2 className="text-xl">{t("Comments", "टिप्पणियाँ")}</h2><ul className="mt-2 space-y-2">{session.comments.map((c) => <li key={c.at + c.text}>{c.text}<span className="block text-sm text-muted">{when(c.at, lang)}</span></li>)}</ul></div>}
          </aside>
          </div>
          <EvidenceThread within={panes} fact={fact.field} />
        </div>
        <DecisionBar session={session} marked={marked} busy={decision.isPending} error={decision.error} note={note} accept={accept} decide={(d) => decision.mutate(d)} />
      </div>
      <div className="hidden print:block"><Dossier session={session} /></div>
    </>
  );
}

export default function Record() {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["session", id], queryFn: () => api.session(id) });
  const locked = useQuery({ queryKey: ["health"], queryFn: api.health });
  const code = usePasscode((s) => s.code);
  if (query.isPending || locked.isPending) return <Loading />;
  if (locked.data?.review_locked && !code) return <PasscodeForm />;
  if (!query.data) return <ErrorNote error={query.error} onRetry={() => void query.refetch()} />;
  return <RecordView key={query.data.status} session={query.data} />;
}
