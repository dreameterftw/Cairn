import { useText } from "../lib/prefs";
import type { RecordStatus as Status } from "../lib/types";
import { Icon, type IconName } from "./Icon";

const STYLE: Record<Status, [IconName, string]> = {
  complete: ["check", "bg-ok-wash text-ok-ink border-ok"],
  incomplete: ["gap", "border-dashed border-muted"],
  inconsistent: ["alert", "bg-alert-wash text-alert border-vermilion"],
  needs_expert_review: ["question", "bg-amber-wash text-amber-ink border-amber"],
};

export function RecordStatus({ status }: { status: Status }) {
  const t = useText();
  const name = {
    complete: t("Complete", "पूरा"),
    incomplete: t("Incomplete", "अधूरा"),
    inconsistent: t("Inconsistent", "असंगत"),
    needs_expert_review: t("Needs expert review", "विशेषज्ञ समीक्षा ज़रूरी"),
  }[status];
  const [icon, style] = STYLE[status];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border py-0.5 pl-2 pr-3 text-sm font-semibold ${style}`}><Icon name={icon} className="size-4" />{name}</span>;
}
