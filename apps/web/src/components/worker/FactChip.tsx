import { api } from "../../lib/api";
import { showValue } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import type { Fact, FieldSpec, Session } from "../../lib/types";
import { EvidenceChip } from "../EvidenceChip";
import { TrustBadge } from "../TrustBadge";

/** One fact as a museum placard: name, value, trust and where it came from. */
export function FactChip({ fact, checking = false, onOpen }: { fact: Fact; checking?: boolean; onOpen: () => void }) {
  const pick = usePick();
  const t = useText();
  const proof = fact.evidence.at(-1);
  return (
    <button data-tap onClick={onOpen} className="w-full rounded-2xl border border-line bg-surface text-left hover:border-muted">
      <span className="flex items-start justify-between gap-3 px-4 pb-2 pt-3">
        <span className="min-w-0">
          <span className="block text-sm text-muted">{pick(fact.label)}{!fact.required && ` (${t("optional", "वैकल्पिक")})`}</span>
          <span className="block text-xl font-semibold">{fact.display ? pick(fact.display) : fact.options.length ? t("Which one?", "कौन सा?") : t("Not recorded", "दर्ज नहीं")}</span>
        </span>
        <TrustBadge trust={checking ? "checking" : fact.trust} />
      </span>
      {proof && <span className="block border-t border-line px-4 py-2"><EvidenceChip evidence={proof} /></span>}
    </button>
  );
}

export function FactDetails({ session, fact, spec }: { session: Session; fact: Fact; spec: FieldSpec | undefined }) {
  const pick = usePick();
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  const dropped = fact.history.filter((o) => !o.active);
  const photo = session.photos.findLast((p) => p.field === fact.field && p.accepted && !p.replaced);
  const heard = session.turns.findLast((x) => x.audio_kept && fact.evidence.some((e) => e.ref_id === x.id));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-3xl font-bold">{fact.display ? pick(fact.display) : t("Not recorded", "दर्ज नहीं")}</p>
        <TrustBadge trust={fact.trust} />
      </div>
      <ul className="list-disc space-y-1 pl-5">{fact.trust_reasons.map((r) => <li key={r.en}>{pick(r)}</li>)}</ul>
      {fact.cannot_provide && <p>{t("Reason given: ", "बताया गया कारण: ")}{fact.cannot_provide}</p>}
      {fact.evidence.length > 0 && (
        <div><h3 className="mb-1 text-lg">{t("Proof", "सबूत")}</h3><ul className="space-y-1">{fact.evidence.map((e) => <li key={e.ref_id + e.quote}><EvidenceChip evidence={e} /></li>)}</ul></div>
      )}
      {photo && <img src={api.photoUrl(session.id, photo.id)} alt={pick(fact.label)} className="max-h-56 w-full rounded-xl bg-sunk object-contain" />}
      {heard && <audio controls preload="none" className="w-full" src={api.audioUrl(session.id, heard.id)}><track kind="captions" /></audio>}
      {dropped.length > 0 && (
        <div>
          <h3 className="text-lg">{t("Earlier values", "पहले के आँकड़े")}</h3>
          <ul className="text-muted">{dropped.map((o) => <li key={o.id}><s>{showValue(o.value, spec, lang)}</s></li>)}</ul>
        </div>
      )}
    </div>
  );
}
