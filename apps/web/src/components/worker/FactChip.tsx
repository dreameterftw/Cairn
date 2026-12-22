import { clock, showValue } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import type { Evidence, Fact, FieldSpec } from "../../lib/types";
import { TrustBadge } from "../TrustBadge";

export function Proof({ evidence }: { evidence: Evidence }) {
  const t = useText();
  if (evidence.type === "photo") return <>{t("Photo", "फ़ोटो")}</>;
  const source = { audio: t("Said", "बोला"), text: t("Typed", "टाइप किया"), form: t("On the form", "फ़ॉर्म पर"), ocr: t("Read from photo", "फ़ोटो से पढ़ा") }[evidence.type];
  return <>{source}: “{evidence.quote}”{evidence.t_start !== null && ` ${t("at", "समय")} ${clock(evidence.t_start)}`}</>;
}

/** One fact with its proof and trust. Tapping it opens the details. */
export function FactChip({ fact, onOpen }: { fact: Fact; onOpen: () => void }) {
  const pick = usePick();
  const t = useText();
  return (
    <button onClick={onOpen} className="flex w-full items-start justify-between gap-3 rounded-2xl bg-surface p-4 text-left hover:bg-sunk">
      <span className="min-w-0">
        <span className="block text-muted">{pick(fact.label)}{!fact.required && ` (${t("optional", "वैकल्पिक")})`}</span>
        <span className="block text-xl font-semibold">{fact.display ? pick(fact.display) : fact.options.length ? t("Which one?", "कौन सा?") : t("Not recorded", "दर्ज नहीं")}</span>
        {fact.evidence.at(-1) && <span className="mt-0.5 block text-sm text-muted"><Proof evidence={fact.evidence.at(-1)!} /></span>}
      </span>
      <TrustBadge trust={fact.trust} />
    </button>
  );
}

export function FactDetails({ fact, spec }: { fact: Fact; spec: FieldSpec | undefined }) {
  const pick = usePick();
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  const dropped = fact.history.filter((o) => !o.active);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-3xl font-bold">{fact.display ? pick(fact.display) : t("Not recorded", "दर्ज नहीं")}</p>
        <TrustBadge trust={fact.trust} />
      </div>
      <ul className="list-disc space-y-1 pl-5">{fact.trust_reasons.map((r) => <li key={r.en}>{pick(r)}</li>)}</ul>
      {fact.cannot_provide && <p>{t("Reason given: ", "बताया गया कारण: ")}{fact.cannot_provide}</p>}
      {fact.evidence.length > 0 && (
        <div><h3 className="text-lg">{t("Proof", "सबूत")}</h3><ul>{fact.evidence.map((e) => <li key={e.ref_id + e.quote}><Proof evidence={e} /></li>)}</ul></div>
      )}
      {dropped.length > 0 && (
        <div>
          <h3 className="text-lg">{t("Earlier values", "पहले के आँकड़े")}</h3>
          <ul className="text-muted">{dropped.map((o) => <li key={o.id}><s>{showValue(o.value, spec, lang)}</s></li>)}</ul>
        </div>
      )}
    </div>
  );
}
