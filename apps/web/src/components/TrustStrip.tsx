import { useText } from "../lib/prefs";
import type { TrustCounts } from "../lib/types";

/** A record's facts at a glance: one mark per fact, in three shapes as well as three colours. */
export function TrustStrip({ trust }: { trust: TrustCounts }) {
  const t = useText();
  const { verified = 0, needs_confirmation: confirm = 0, unresolved = 0 } = trust;
  const all = verified + confirm + unresolved;
  const marks = [...Array<string>(verified).fill("h-4 bg-ok"), ...Array<string>(confirm).fill("h-2.5 bg-amber"), ...Array<string>(unresolved).fill("h-4 border border-vermilion")];
  return (
    <span className="inline-block">
      <span aria-hidden className="flex h-4 items-end gap-0.5">{marks.map((m, i) => <span key={i} className={`w-1.5 rounded-sm ${m}`} />)}</span>
      <span className="font-mono text-xs text-muted">{t(`${verified} of ${all} verified`, `${all} में से ${verified} सत्यापित`)}</span>
    </span>
  );
}
