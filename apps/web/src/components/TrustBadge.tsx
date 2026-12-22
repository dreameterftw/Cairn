import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import { feel } from "../lib/feel";
import { useText } from "../lib/prefs";
import type { Trust } from "../lib/types";
import { Icon } from "./Icon";

export type TrustState = Trust | "checking";

const LOOK: Record<TrustState, { icon: "check" | "question" | "gap" | "dots"; style: string }> = {
  verified: { icon: "check", style: "bg-ok-wash text-ok-ink border-ok" },
  needs_confirmation: { icon: "question", style: "bg-amber-wash text-amber-ink border-amber" },
  unresolved: { icon: "gap", style: "bg-alert-wash text-alert border-vermilion border-dashed" },
  checking: { icon: "dots", style: "shimmer text-ink border-line" },
};

/** Icon, words and colour together. It passes through "Checking" while the server decides. */
export function TrustBadge({ trust }: { trust: TrustState }) {
  const t = useText();
  const before = useRef(trust);
  useEffect(() => {
    if (before.current === "checking" && trust !== "checking") (trust === "verified" ? feel.settled : feel.attention)();
    before.current = trust;
  }, [trust]);
  const name = {
    verified: t("Verified", "सत्यापित"),
    needs_confirmation: t("Needs confirmation", "पुष्टि बाकी"),
    unresolved: t("Unresolved", "अनसुलझा"),
    checking: t("Checking", "जाँच हो रही है"),
  }[trust];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border py-0.5 pl-1.5 pr-2.5 text-sm font-semibold transition-colors duration-300 ${LOOK[trust].style}`}>
      <span className="relative grid size-4 place-items-center">
        <AnimatePresence initial={false} mode="popLayout">
          <m.span key={trust} initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, opacity: 0 }} transition={{ duration: 0.25 }}><Icon name={LOOK[trust].icon} className="size-4" /></m.span>
        </AnimatePresence>
      </span>
      {name}
    </span>
  );
}
