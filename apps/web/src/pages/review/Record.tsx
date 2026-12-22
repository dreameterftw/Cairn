import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnswerTicket } from "../../components/AnswerTicket";
import { PasscodeForm } from "../../components/ConsoleShell";
import { Dossier } from "../../components/Dossier";
import { EvidenceViewer } from "../../components/EvidenceViewer";
import { RecordStatus } from "../../components/RecordStatus";
import { ErrorNote, Loading } from "../../components/states";
import { TrustBadge } from "../../components/TrustBadge";
import { api } from "../../lib/api";
import { fieldSpec, when } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import { needsPasscode, review, usePasscode, type Decision } from "../../lib/review";
import type { Fact, Session } from "../../lib/types";

const URGENCY = { unresolved: 0, needs_confirmation: 1, verified: 2 };

function FactTable({ facts, chosen, marked, canMark, onChoose, onMark }: {
  facts: Fact[]; chosen: string; marked: string[]; canMark: boolean; onChoose: (f: string) => void; onMark: (f: string) => void;
}) {
  const t = useText();
  const pick = usePick();
  return (
    <ul className="divide-y divide-line">
      {facts.map((f) => (
        <li key={f.field} className={`flex items-center gap-3 rounded-xl px-2 ${chosen === f.field ? "bg-surface" : ""}`}>
          {canMark && <input type="checkbox" className="size-5 shrink-0 accent-[var(--amber-ink)]" checked={marked.includes(f.field)} onChange={() => onMark(f.field)} aria-label={t(`Send back: ${f.label.en}`, `वापस भेजें: ${f.label.hi}`)} />}
          <button className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 text-left" aria-current={chosen === f.field} onClick={() => onChoose(f.field)}>
            <span><span className="block text-sm text-muted">{pick(f.label)}{f.changed_since_return && <strong className="text-amber-ink"> {t("changed", "बदला")}</strong>}</span><span className="text-lg font-semibold">{f.display ? pick(f.display) : t("Not recorded", "दर्ज नहीं")}</span></span>
            <TrustBadge trust={f.trust} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function DecisionPanel({ session, marked, busy, error, decide }: { session: Session; marked: string[]; busy: boolean; error: Error | null; decide: (d: Decision) => void }) {
  const t = useText();
  const [note, setNote] = useState("");
  const send = (action: Decision["action"]) => decide({ action, note, fields: marked });
  if (session.status !== "SUBMITTED") {
    const state = { IN_PROGRESS: t("The worker has not sent this yet.", "वर्कर ने इसे अभी नहीं भेजा है।"), RETURNED: t("Sent back. Waiting for the worker.", "वापस भेजा गया। वर्कर का इंतज़ार है।"), ACCEPTED_FOR_RECORD: t("Filed for the record.", "रिकॉर्ड में फ़ाइल हुआ।"), SUBMITTED: "" }[session.status];
    return <div className="panel"><p className="font-semibold">{state}</p>{session.decision_note && <p className="mt-1 text-muted">{session.decision_note}</p>}</div>;
  }
  return (
    <div className="panel">
      <h2 className="text-xl">{t("Your decision", "आपका फ़ैसला")}</h2>
      <label className="mt-3 block"><span className="text-muted">{t("Note", "टिप्पणी")}</span><textarea className="field mt-1" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("What should the worker fix?", "वर्कर क्या ठीक करे?")} /></label>
      {error && <div className="mt-3"><ErrorNote error={error} /></div>}
      <div className="mt-3 grid gap-3">
        <button className="btn btn-dark" disabled={busy || !note.trim()} onClick={() => send("return")}>{marked.length ? t(`Return ${marked.length} marked items`, `चुनी हुई ${marked.length} चीज़ें वापस भेजें`) : t("Return to worker", "वर्कर को वापस भेजें")}</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => send("accept")}>{t("Accept for record", "रिकॉर्ड के लिए स्वीकारें")}</button>
        <button className="btn btn-quiet" disabled={busy || !note.trim()} onClick={() => { send("comment"); setNote(""); }}>{t("Only add a comment", "सिर्फ़ टिप्पणी जोड़ें")}</button>
      </div>
      <p className="mt-3 text-sm text-muted">{t("Accepting means the record is complete enough to file. It is not approval of the work and says nothing about safety.", "स्वीकारने का मतलब है कि रिकॉर्ड फ़ाइल करने लायक है। यह काम की मंज़ूरी नहीं है और सुरक्षा के बारे में कुछ नहीं कहता।")}</p>
    </div>
  );
}

function RecordView({ session }: { session: Session }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const queries = useQueryClient();
  const facts = [...session.facts].sort((a, b) => URGENCY[a.trust] - URGENCY[b.trust]);
  const [chosen, setChosen] = useState(facts[0].field);
  const [marked, setMarked] = useState<string[]>([]);
  const decision = useMutation({
    mutationFn: (d: Decision) => review.decide(session.id, d),
    onSuccess: (next) => { queries.setQueryData(["session", session.id], next); void queries.invalidateQueries({ queryKey: ["queue"] }); },
  });
  const fact = session.facts.find((f) => f.field === chosen)!;
  const mark = (f: string) => setMarked((m) => (m.includes(f) ? m.filter((x) => x !== f) : [...m, f]));

  useEffect(() => {
    const move = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, audio") || (e.key !== "j" && e.key !== "k")) return;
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl">{pick(session.pack.title)}</h1>
            <p className="text-muted">{when(session.created_at, lang)}{session.synthetic && ` · ${t("synthetic demo", "कृत्रिम डेमो")}`}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <RecordStatus status={session.record_status} />
            <Link className="btn btn-quiet" to={`/audit/${session.id}`}>{t("Audit trail", "ऑडिट ट्रेल")}</Link>
            <a className="btn btn-quiet" href={api.proofUrl(session.id)} download>{t("Download proof file", "सबूत फ़ाइल डाउनलोड करें")}</a>
            <button className="btn btn-quiet" onClick={() => window.print()}>{t("Print report", "रिपोर्ट प्रिंट करें")}</button>
          </div>
        </div>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[24rem_1fr] xl:grid-cols-[24rem_1fr_21rem]">
          <section>
            <h2 className="text-xl">{t("Facts", "तथ्य")}</h2>
            <p className="mb-2 text-sm text-muted">{session.status === "SUBMITTED" ? t("Tick the ones to send back. J and K move through the list.", "जो वापस भेजने हैं उन्हें चुनें। J और K से सूची में चलें।") : t("J and K move through the list.", "J और K से सूची में चलें।")}</p>
            <FactTable facts={facts} chosen={chosen} marked={marked} canMark={session.status === "SUBMITTED"} onChoose={setChosen} onMark={mark} />
          </section>
          <EvidenceViewer session={session} fact={fact} spec={fieldSpec(session, chosen)} />
          <aside className="space-y-4 lg:col-start-2 xl:col-start-3">
            <DecisionPanel session={session} marked={marked} busy={decision.isPending} error={decision.error} decide={(d) => decision.mutate(d)} />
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
