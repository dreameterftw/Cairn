import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { when } from "../lib/format";
import { usePick, usePrefs, useText } from "../lib/prefs";
import type { Session } from "../lib/types";
import { EvidenceChip } from "./EvidenceChip";
import { RecordStatus } from "./RecordStatus";
import { TrustBadge } from "./TrustBadge";

function AuditMark({ session }: { session: Session }) {
  const t = useText();
  const [code, setCode] = useState<string>();
  const url = `${window.location.origin}/audit/${session.id}?head=${session.audit_head}`;
  useEffect(() => { void import("qrcode").then((q) => q.toDataURL(url, { margin: 1, width: 300 })).then(setCode); }, [url]);
  return (
    <section className="flex flex-wrap items-center gap-5 border-t border-line pt-5 print:break-inside-avoid">
      {code && <img src={code} alt={t("QR code to verify this report", "रिपोर्ट जाँचने का QR कोड")} className="size-32 rounded-lg" />}
      <div className="min-w-0 flex-1">
        <h2 className="text-xl">{t("Integrity code", "प्रमाण कोड")}</h2>
        <p className="mt-1 break-all font-mono text-sm">{session.audit_head}</p>
        <p className="mt-2 text-sm text-muted">{t("Scan to compare this printed code with the live audit trail. If the record is edited later, they will not match.", "इस छपे कोड को ऑडिट ट्रेल से मिलाने के लिए स्कैन करें। बाद में रिकॉर्ड बदला गया तो कोड नहीं मिलेगा।")}</p>
        <a className="btn btn-quiet mt-3 print:hidden" href={api.proofUrl(session.id)} download>{t("Download proof file", "सबूत फ़ाइल डाउनलोड करें")}</a>
      </div>
    </section>
  );
}

/** The review-ready report. The same component is used on screen and for printing. */
export function Dossier({ session }: { session: Session }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const photos = session.photos.filter((p) => p.accepted && !p.replaced);
  const photoNames = new Map(session.facts.map((f) => [f.field, pick(f.label)]));
  return (
    <article className="space-y-8 rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-8 print:border-0 print:shadow-none print:rounded-none print:bg-white print:p-0 print:text-black">
      <header>
        {session.synthetic && <p className="mb-2 font-semibold text-alert">{t("Synthetic demo record", "कृत्रिम डेमो रिकॉर्ड")}</p>}
        <p className="text-sm font-semibold tracking-wide text-muted">{t("Dossier", "डोज़ियर")}</p>
        <h1 className="display mt-1 text-4xl">{pick(session.pack.title)}</h1>
        <p className="mt-2 text-muted">{when(session.created_at, lang)}</p>
        <p className="accession mt-1">{t("Accession no.", "प्रविष्टि संख्या")} {session.audit_head.slice(0, 12)}</p>
        <div className="mt-4"><RecordStatus status={session.record_status} /></div>
        <p className="mt-3 max-w-prose">{t("This report records evidence. It does not say whether the work is safe, sound or permitted.", "यह रिपोर्ट सबूत दर्ज करती है। काम सुरक्षित, मज़बूत या अनुमति वाला है या नहीं, यह नहीं बताती।")}</p>
        {session.pack.synthetic_notice && <p className="mt-1 text-sm text-muted">{session.pack.synthetic_notice}</p>}
      </header>

      <section>
        <h2 className="text-xl">{t("Facts and proof", "तथ्य और सबूत")}</h2>
        <dl className="mt-2 divide-y divide-line">
          {session.facts.filter((f) => f.required || f.value !== null).map((f) => (
            <div key={f.field} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_1.4fr_11rem] print:grid-cols-[1fr_1.6fr_11rem] print:break-inside-avoid">
              <dt className="text-muted">{pick(f.label)}</dt>
              <dd>
                <span className="text-lg font-semibold">{f.display ? pick(f.display) : t("Not recorded", "दर्ज नहीं")}</span>
                {f.cannot_provide && <span className="block text-sm">{f.cannot_provide}</span>}
                {f.type !== "photo" && f.evidence.map((e) => <span key={e.ref_id + e.quote} className="mt-1 block"><EvidenceChip evidence={e} /></span>)}
              </dd>
              <dd><TrustBadge trust={f.trust} /></dd>
            </div>
          ))}
        </dl>
      </section>

      {photos.length > 0 && (
        <section>
          <h2 className="text-xl">{t("Photos", "फ़ोटो")}</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 print:grid-cols-3">
            {photos.map((p) => (
              <figure key={p.id} className="print:break-inside-avoid">
                <img src={api.photoUrl(session.id, p.id)} alt={photoNames.get(p.field) ?? p.field} className="aspect-4/3 w-full rounded-xl bg-sunk object-cover" />
                <figcaption className="mt-1 text-sm">{photoNames.get(p.field)}<span className="block text-muted">{p.taken_at ? t(`Taken ${when(p.taken_at, lang)}`, `समय: ${when(p.taken_at, lang)}`) : t("Time taken: unknown", "फ़ोटो का समय: पता नहीं")}</span></figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-xl">{t("Still open", "अभी बाकी")}</h2>
        {session.issues.length ? <ul className="mt-2 list-disc space-y-1 pl-5">{session.issues.map((i) => <li key={i.id}>{pick(i.message)}</li>)}</ul> : <p className="mt-2 text-muted">{t("No open items.", "कुछ बाकी नहीं।")}</p>}
      </section>

      {session.tickets.length > 0 && (
        <section>
          <h2 className="text-xl">{t("Questions sent to experts", "विशेषज्ञों को भेजे सवाल")}</h2>
          <ul className="mt-2 divide-y divide-line">{session.tickets.map((x) => <li key={x.id} className="py-3 print:break-inside-avoid"><p className="font-semibold">“{x.question}”</p><p className="text-muted">{x.status === "open" ? t(`Waiting for: ${x.escalate_to}`, `इंतज़ार: ${x.escalate_to}`) : `${x.answered_by}: ${x.answer}`}</p></li>)}</ul>
        </section>
      )}

      <details className="print:hidden"><summary className="text-xl font-semibold">{t("Everything that was said", "जो कुछ कहा गया")}</summary>
        <ol className="mt-3 space-y-2">{session.turns.map((x) => <li key={x.id}>“{x.text}” <span className="text-sm text-muted">{when(x.at, lang)}</span></li>)}</ol>
      </details>
      <AuditMark session={session} />
    </article>
  );
}
