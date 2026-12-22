import { useText } from "../lib/prefs";
import type { RecordStatus as Status } from "../lib/types";

const STYLE: Record<Status, string> = {
  complete: "bg-[var(--stone-a)] text-[var(--stone-ink)]",
  incomplete: "border-2 border-dashed border-muted",
  inconsistent: "bg-alert-wash text-alert",
  needs_expert_review: "bg-amber text-[#2a2724]",
};

export function RecordStatus({ status }: { status: Status }) {
  const t = useText();
  const name = {
    complete: t("Complete", "पूरा"),
    incomplete: t("Incomplete", "अधूरा"),
    inconsistent: t("Inconsistent", "असंगत"),
    needs_expert_review: t("Needs expert review", "विशेषज्ञ समीक्षा ज़रूरी"),
  }[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 font-semibold ${STYLE[status]}`}>{name}</span>;
}
