import { useState } from "react";
import { api } from "../lib/api";
import { clock, showValue, when } from "../lib/format";
import { usePick, usePrefs, useText } from "../lib/prefs";
import type { Evidence, Fact, FieldSpec, Photo, Session, Turn } from "../lib/types";
import { TrustBadge } from "./TrustBadge";
import { Waveform } from "./Waveform";

/** The transcript with the exact quoted words marked. */
function Quoted({ turn, quote }: { turn: Turn; quote: string | null }) {
  const at = quote ? turn.text.toLowerCase().indexOf(quote.toLowerCase()) : -1;
  if (!quote || at < 0) return <p data-proof className="text-xl">“{turn.text}”</p>;
  return <p className="text-xl">“{turn.text.slice(0, at)}<mark data-proof>{turn.text.slice(at, at + quote.length)}</mark>{turn.text.slice(at + quote.length)}”</p>;
}

function SpokenProof({ session, evidence }: { session: Session; evidence: Evidence }) {
  const t = useText();
  const [now, setNow] = useState(0);
  const turn = session.turns.find((x) => x.id === evidence.ref_id);
  const start = evidence.t_start ?? 0;
  if (!turn) return null;
  const source = { voice: t("Spoken", "बोला गया"), typed: t("Typed", "टाइप किया"), form: t("Copied from a form", "फ़ॉर्म से लिखा") }[turn.source];
  return (
    <div className="panel">
      <p className="mb-2 text-muted">{source}{evidence.t_start !== null && `, ${clock(start)} – ${clock(evidence.t_end ?? start)}`}</p>
      <Quoted turn={turn} quote={evidence.quote} />
      {turn.source === "voice" && (
        <>
          {turn.audio_kept
            ? <><Waveform src={api.audioUrl(session.id, turn.id)} from={start} to={evidence.t_end ?? undefined} onTime={setNow} />
              <p className="mt-2 text-sm text-muted">{turn.segments.map((s) => <span key={s.start} className={now >= s.start && now < s.end ? "font-semibold text-ink underline decoration-amber decoration-2 underline-offset-4" : ""}>{s.text} </span>)}</p></>
            : <p className="mt-3 text-muted">{t("The recording was deleted after it was written down. The worker did not choose to keep it.", "लिखने के बाद रिकॉर्डिंग मिटा दी गई। वर्कर ने उसे रखना नहीं चुना था।")}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">{t("Recogniser confidence", "पहचान का भरोसा")}</dt><dd>{turn.confidence === null ? t("Not given", "नहीं बताया") : `${Math.round(turn.confidence * 100)}%`}</dd></div>
            <div><dt className="text-muted">{t("Sound", "आवाज़")}</dt><dd>{turn.quality ? ({ good: t("Clear", "साफ़"), noisy: t("Noisy", "शोर"), clipped: t("Distorted", "फटी हुई") }[turn.quality.verdict] ?? t("Not measured", "नहीं मापा")) : "–"}{turn.quality?.snr_db != null && ` (${turn.quality.snr_db} dB)`}</dd></div>
            <div><dt className="text-muted">{t("Recogniser", "पहचानने वाला")}</dt><dd>{turn.synthetic ? t("Scripted demo clip", "डेमो क्लिप") : turn.provider}</dd></div>
          </dl>
        </>
      )}
    </div>
  );
}

function PhotoProof({ session, photo, marked }: { session: Session; photo: Photo; marked: Evidence | undefined }) {
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  const region = marked?.region;
  const rows = [
    [t("Sharpness", "स्पष्टता"), `${photo.sharpness}`],
    [t("Brightness", "रोशनी"), `${photo.brightness} / 255`],
    [t("Size", "आकार"), `${photo.width} × ${photo.height}`],
    [t("Time in file", "फ़ाइल में समय"), photo.taken_at ? when(photo.taken_at, lang) : t("Unknown", "पता नहीं")],
    [t("Location in file", "फ़ाइल में जगह"), photo.gps ? photo.gps.join(", ") : t("Unknown", "पता नहीं")],
    [t("Faces", "चेहरे"), photo.faces_blurred ? t("Blurred by the worker", "वर्कर ने धुंधले किए") : photo.faces ? t(`${photo.faces} possible`, `${photo.faces} संभव`) : t("None found", "नहीं मिले")],
  ];
  return (
    <div className="panel">
      <a href={api.photoUrl(session.id, photo.id)} target="_blank" rel="noreferrer" className="relative mx-auto block w-fit" aria-label={t("Open the full photo", "पूरी फ़ोटो खोलें")}>
        <img src={api.photoUrl(session.id, photo.id)} alt="" data-proof={region ? undefined : true} className="max-h-[28rem] max-w-full rounded-xl bg-sunk" />
        {region && <span aria-hidden data-proof className="absolute border-4 border-amber" style={{ left: `${region[0] * 100}%`, top: `${region[1] * 100}%`, width: `${region[2] * 100}%`, height: `${region[3] * 100}%` }} />}
      </a>
      <h3 className="mt-4 text-base">{t("Photo quality", "फ़ोटो की गुणवत्ता")}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{rows.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-mono">{v}</dd></div>)}</dl>
      {photo.problems.includes("used_in_other_record") && <p className="mt-3 font-semibold text-alert">{t("This photo also appears in another record.", "यही फ़ोटो दूसरे रिकॉर्ड में भी है।")}</p>}
      {photo.ocr && <div className="mt-4"><h3 className="text-base">{t("Text read by software", "सॉफ़्टवेयर ने पढ़ा")}</h3>{photo.ocr.length ? <ul>{photo.ocr.map((l, i) => <li key={i}>“{l.text}” <span className="text-muted">{Math.round(l.conf * 100)}%</span></li>)}</ul> : <p className="text-muted">{t("No text found", "कोई शब्द नहीं मिला")}</p>}</div>}
    </div>
  );
}

function History({ fact, spec }: { fact: Fact; spec: FieldSpec | undefined }) {
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  if (fact.history.length < 2 && !fact.history.some((o) => !o.active)) return null;
  return (
    <div className="panel"><h3 className="text-lg">{t("Every value recorded", "अब तक के सभी आँकड़े")}</h3>
      <ol className="mt-2 divide-y divide-line">{fact.history.map((o) => (
        <li key={o.id} className="flex flex-wrap justify-between gap-x-4 py-2"><span className={o.active ? "font-semibold" : "line-through"}>{showValue(o.value, spec, lang)}</span><span className="text-sm text-muted">{o.dropped ?? t("In use", "चालू")}, {when(o.at, lang)}</span></li>
      ))}</ol>
    </div>
  );
}

/** Everything behind one fact: words, sound, photos and earlier values. */
export function EvidenceViewer({ session, fact, spec }: { session: Session; fact: Fact; spec: FieldSpec | undefined }) {
  const t = useText();
  const pick = usePick();
  const spoken = fact.evidence.filter((e) => e.type === "audio" || e.type === "text" || e.type === "form");
  const photos = session.photos.filter((p) => p.field === fact.field && p.accepted && !p.replaced);
  return (
    <section aria-label={t("Evidence", "सबूत")} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{pick(fact.label)}: {fact.display ? pick(fact.display) : t("not recorded", "दर्ज नहीं")}</h2>
        <TrustBadge trust={fact.trust} />
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-muted">{fact.trust_reasons.map((r) => <li key={r.en}>{pick(r)}</li>)}</ul>
      {fact.cannot_provide && <p className="panel">{t("The worker could not get this: ", "वर्कर यह नहीं दे सका: ")}<strong>{fact.cannot_provide}</strong></p>}
      {spoken.map((e) => <SpokenProof key={e.ref_id + e.quote} session={session} evidence={e} />)}
      {photos.map((p) => <PhotoProof key={p.id} session={session} photo={p} marked={fact.evidence.find((e) => e.type === "ocr" && e.ref_id === p.id)} />)}
      {!spoken.length && !photos.length && !fact.cannot_provide && <p className="panel text-muted">{t("There is no proof for this item, so Cairn shows no value.", "इस चीज़ का कोई सबूत नहीं है, इसलिए Cairn कोई आँकड़ा नहीं दिखाता।")}</p>}
      <History fact={fact} spec={spec} />
    </section>
  );
}
