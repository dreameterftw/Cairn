import { useText } from "../lib/prefs";
import { Icon } from "./Icon";

export function UrgentTag() {
  const t = useText();
  return <span className="inline-flex items-center gap-1 rounded-full bg-alert-wash px-3 py-1 text-sm font-semibold text-alert"><Icon name="alert" className="size-4" />{t("Urgent", "ज़रूरी")}</span>;
}
