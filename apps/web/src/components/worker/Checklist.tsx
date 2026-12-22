import { Link } from "react-router-dom";
import { usePick, useText } from "../../lib/prefs";
import type { Session } from "../../lib/types";
import { TrustBadge } from "../TrustBadge";

/** The whole job at a glance, beside the question. Shown on computers only. */
export function Checklist({ session, current, onOpen }: { session: Session; current: string | null; onOpen: (field: string) => void }) {
  const t = useText();
  const pick = usePick();
  const open = session.issues.length;
  return (
    <aside aria-label={t("Checklist", "चेकलिस्ट")} className="sticky top-4 mt-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-line bg-surface p-5 lg:block">
      <h2 className="text-xl">{t("Checklist", "चेकलिस्ट")}</h2>
      <ol className="mt-3 space-y-4">
        {session.pack.steps.map((step, i) => (
          <li key={step.id} aria-current={step.id === current ? "step" : undefined} className="rounded-2xl p-2 aria-[current]:bg-amber-wash">
            <h3 className="px-2 text-sm font-semibold">{i + 1}. {pick(step.title)}</h3>
            <ul className="mt-1">
              {step.fields.map((spec) => {
                const fact = session.facts.find((f) => f.field === spec.key)!;
                return (
                  <li key={spec.key}>
                    <button className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-sunk" onClick={() => onOpen(spec.key)}>
                      <span className="min-w-0"><span className="block text-sm text-muted">{pick(fact.label)}</span><span className="block truncate font-semibold">{fact.display ? pick(fact.display) : t("Not recorded", "दर्ज नहीं")}</span></span>
                      <TrustBadge trust={fact.trust} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <div className="mt-5 grid gap-2">
        {open > 0 && <Link className="btn btn-quiet" to={`/app/s/${session.id}/issues`}>{t(`Open items: ${open}`, `बाकी चीज़ें: ${open}`)}</Link>}
        <Link className="btn btn-dark" to={`/app/s/${session.id}/dossier`}>{t("See the report", "रिपोर्ट देखें")}</Link>
      </div>
    </aside>
  );
}
