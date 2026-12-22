import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { AuditChain } from "../../components/AuditChain";
import { ErrorNote, Loading } from "../../components/states";
import { useEventNames } from "../../lib/events";
import { api } from "../../lib/api";
import { when } from "../../lib/format";
import { usePrefs, useText } from "../../lib/prefs";
import { review, type AuditEvent, type AuditReport } from "../../lib/review";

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
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3">
      <div className="flex flex-col items-center"><span className="grid h-8 w-full place-items-center rounded-[50%] bg-sunk font-mono text-sm">{event.seq}</span><span className="w-0.5 flex-1 bg-line" /></div>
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
  const names = useEventNames();
  const [printed, setPrinted] = useState(params.get("head") ?? "");
  const log = useQuery({ queryKey: ["audit", id], queryFn: () => review.audit(id) });
  const session = useQuery({ queryKey: ["session", id], queryFn: () => api.session(id) });
  const [runs, setRuns] = useState(0);
  const check = useMutation({ mutationFn: (alter?: number) => review.verify(id, alter), onSuccess: () => setRuns((n) => n + 1) });
  const report = check.data ?? (params.get("head") ? log.data?.report : undefined);
  const altered = check.variables;
  if (log.isPending) return <Loading />;
  if (!log.data) return <ErrorNote error={log.error} onRetry={() => void log.refetch()} />;
  const { events } = log.data;
  return (
    <article className="mx-auto max-w-5xl">
      <h1 className="display text-5xl">{t("Audit trail", "ऑडिट ट्रेल")}</h1>
      <p className="mt-2 max-w-prose text-muted">{t("Each event carries a code made from its contents and the code before it.", "हर घटना का कोड उसकी जानकारी और पिछले कोड से बनता है।")}</p>
      <p className="accession mt-2">{t("Accession no.", "प्रविष्टि संख्या")} {events.at(-1)?.hash}</p>
      <form className="panel mt-6" onSubmit={(e) => { e.preventDefault(); check.mutate(undefined); }}>
        <AuditChain events={events} report={report} names={names} run={runs} />
        <label className="mt-3 block"><span className="font-semibold">{t("Code printed on the report (optional)", "रिपोर्ट पर छपा कोड (वैकल्पिक)")}</span>
          <input className="field mt-2 font-mono text-sm" value={printed} onChange={(e) => setPrinted(e.target.value)} spellCheck={false} /></label>
        <div className="mt-3 flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={check.isPending}>{t("Verify integrity", "जाँच करें")}</button>
          {session.data?.synthetic && events.length > 2 && <button type="button" className="btn btn-quiet" disabled={check.isPending} onClick={() => check.mutate(Math.ceil(events.length / 2))}>{t("Show what tampering looks like", "छेड़छाड़ होने पर क्या दिखता है")}</button>}
        </div>
        {check.isError && <div className="mt-3"><ErrorNote error={check.error} /></div>}
        {report && altered !== undefined && <p className="mt-4 rounded-xl bg-amber-wash px-4 py-2">{t(`Demo: event ${altered} was changed in a temporary copy, and the same check was run on it. The stored record is untouched.`, `डेमो: एक अस्थायी कॉपी में घटना ${altered} बदली गई और वही जाँच उस पर चलाई गई। असली रिकॉर्ड नहीं बदला।`)}</p>}
        {report && <Result report={report} printed={printed} />}
      </form>
      <h2 className="mb-4 mt-10 text-2xl">{t("Events", "घटनाएँ")}</h2>
      <ol>{events.map((e) => <EventRow key={e.seq} event={e} />)}</ol>
    </article>
  );
}
