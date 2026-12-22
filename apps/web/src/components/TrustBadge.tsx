import { useText } from "../lib/prefs";
import type { Trust } from "../lib/types";
import { Icon } from "./Icon";

const LOOK: Record<Trust, { icon: "check" | "question" | "gap"; style: string }> = {
  verified: { icon: "check", style: "bg-[var(--stone-a)] text-[var(--stone-ink)]" },
  needs_confirmation: { icon: "question", style: "bg-amber text-[#2a2724]" },
  unresolved: { icon: "gap", style: "border-2 border-dashed border-muted" },
};

export function TrustBadge({ trust }: { trust: Trust }) {
  const t = useText();
  const name = {
    verified: t("Verified", "सत्यापित"),
    needs_confirmation: t("Needs confirmation", "पुष्टि बाकी"),
    unresolved: t("Unresolved", "अनसुलझा"),
  }[trust];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 pl-1.5 pr-2.5 text-sm font-semibold ${LOOK[trust].style}`}>
      <Icon name={LOOK[trust].icon} className="size-4" />
      {name}
    </span>
  );
}
