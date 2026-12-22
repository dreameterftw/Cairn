import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { ErrorNote, Loading } from "../../components/states";
import { when } from "../../lib/format";
import { usePrefs, useText } from "../../lib/prefs";
import { review, type AuditEvent, type AuditReport } from "../../lib/review";

function useEventNames(): Record<string, string> {
  const t = useText();
  return {
    session_started: t("Job started", "काम शुरू हुआ"), turn: t("Worker spoke or typed", "वर्कर ने बोला या लिखा"),
    form_value: t("Form value copied", "फ़ॉर्म का आँकड़ा लिखा"), value_captured: t("Value recorded", "आँकड़ा दर्ज"),
    value_corrected: t("Worker corrected a value", "वर्कर ने आँकड़ा सुधारा"), needs_question: t("Unclear, asked again", "साफ़ नहीं, फिर पूछा"),
    quote_rejected: t("Value rejected, words not found", "आँकड़ा हटाया, शब्द नहीं मिले"), confirmed: t("Worker confirmed", "वर्कर ने पुष्टि की"),
    chosen: t("Worker chose a value", "वर्कर ने आँकड़ा चुना"), rejected_by_worker: t("Worker said it was wrong", "वर्कर ने ग़लत बताया"),
    photo: t("Photo checked", "फ़ोटो जाँची"), faces_blurred: t("Face blurred", "चेहरा धुंधला किया"), audio_unusable: t("Recording not usable", "रिकॉर्डिंग काम की नहीं"),
    cannot_provide: t("Worker could not get an item", "वर्कर कुछ नहीं दे सका"), refused_and_escalated: t("Refused and sent to an expert", "मना किया और विशेषज्ञ को भेजा"),
    submitted: t("Sent for review", "समीक्षा के लिए भेजा"), returned: t("Returned to worker", "वर्कर को लौटाया"), comment: t("Reviewer commented", "रिव्यूअर की टिप्पणी"),
    escalation_resolved: t("Expert answered", "विशेषज्ञ ने जवाब दिया"), accepted_for_record: t("Accepted for record", "रिकॉर्ड के लिए स्वीकारा"),
  };
}

function CheckLine({ ok, good, bad }: { ok: boolean; good: string; bad: string }) {
  return <li className={ok ? "" : "font-semibold text-alert"}>{ok ? "✓ " : "✗ "}{ok ? good : bad}</li>;
}

function Result({ report, printed }: { report: AuditReport; printed: string }) {
  const t = useText();
  const known = printed.trim().toLowerCase();
  return (
    <ul role="status" className="mt-4 space-y-1 text-lg">
      <CheckLine ok={report.intact} good={t(`All ${report.events} events are in order and unchanged`, `सभी ${report.events} घटनाएँ क्रम में हैं और बदली नहीं गईं`)} bad={report.reason ?? t("The chain is broken", "कड़ी टूटी है")} />
      <CheckLine ok={report.matches_record} good={t("The record matches the last event", "रिकॉर्ड आख़िरी घटना से मेल खाता है")} bad={t("The record was changed without an event", "बिना घटना के रिकॉर्ड बदला गया")} />
      <CheckLine ok={report.files_ok} good={t("Photo files are unchanged", "फ़ोटो फ़ाइलें नहीं बदलीं")} bad={t("A photo file is missing or was changed", "कोई फ़ोटो फ़ाइल ग़ायब है या बदली गई")} />
      {known && <CheckLine ok={known === report.head} good={t("Your printed code matches", "आपका छपा कोड मेल खाता है")} bad={t("Your printed code does not match. The record has new events since it was printed, or it was altered.", "आपका छपा कोड मेल नहीं खाता। छपने के बाद नई घटनाएँ जुड़ी हैं, या रिकॉर्ड बदला गया है।")} />}
    </ul>
  );
}

function EventRow({ event }: { event: AuditEvent }) {
  const lang = usePrefs((s) => s.lang);
  const names = useEventNames();
  const { state: _, ...details } = event.payload;
  return (
    <li className="grid grid-cols-[2.75rem_1fr] gap-x-3">
      <div className="flex flex-col items-center"><span className="grid h-8 w-full place-items-center rounded-[50%] bg-[var(--stone-a)] text-sm font-semibold text-[var(--stone-ink)]">{event.seq}</span><span className="w-0.5 flex-1 bg-line" /></div>
      <details className="pb-5"><summary><span className="font-semibold">{names[event.type] ?? event.type}</span> <span className="text-sm text-muted">{when(event.at, lang)}</span><span className="block truncate font-mono text-xs text-muted">{event.hash}</span></summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-surface p-3 font-mono text-xs">{JSON.stringify(details, null, 2)}</pre>
      </details>
    </li>
  );
}

export default function Audit() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const t = useText();
  const [printed, setPrinted] = useState(params.get("head") ?? "");
  const log = useQuery({ queryKey: ["audit", id], queryFn: () => review.audit(id) });
  const check = useMutation({ mutationFn: () => review.verify(id) });
  const report = check.data ?? (params.get("head") ? log.data?.report : undefined);
  if (log.isPending) return <Loading />;
  if (!log.data) return <div className="mx-auto max-w-3xl p-5"><ErrorNote error={log.error} onRetry={() => void log.refetch()} /></div>;
  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-6">
      <h1 className="text-4xl">{t("Audit trail", "ऑडिट ट्रेल")}</h1>
      <p className="mt-2 text-muted">{t("Each event carries a code made from its contents and the code before it.", "हर घटना का कोड उसकी जानकारी और पिछले कोड से बनता है।")}</p>
      <form className="panel mt-6" onSubmit={(e) => { e.preventDefault(); check.mutate(); }}>
        <label className="block"><span className="font-semibold">{t("Code printed on the report (optional)", "रिपोर्ट पर छपा कोड (वैकल्पिक)")}</span>
          <input className="field mt-2 font-mono text-sm" value={printed} onChange={(e) => setPrinted(e.target.value)} spellCheck={false} /></label>
        <button className="btn btn-primary mt-3" disabled={check.isPending}>{t("Verify integrity", "जाँच करें")}</button>
        {check.isError && <div className="mt-3"><ErrorNote error={check.error} /></div>}
        {report && <Result report={report} printed={printed} />}
      </form>
      <h2 className="mb-4 mt-10 text-2xl">{t("Events", "घटनाएँ")}</h2>
      <ol>{log.data.events.map((e) => <EventRow key={e.seq} event={e} />)}</ol>
    </article>
  );
}
