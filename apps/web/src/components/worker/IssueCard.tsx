import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { usePick, useText } from "../../lib/prefs";
import type { Issue } from "../../lib/types";
import { Icon } from "../Icon";

const FAR = 110;

/** Swipe right to fix, left to look at later. The buttons do the same without swiping. */
export function IssueCard({ issue, onFix, onLater, children }: { issue: Issue; onFix?: () => void; onLater?: () => void; children: ReactNode }) {
  const t = useText();
  const pick = usePick();
  return (
    <li className="relative">
      <div aria-hidden className="absolute inset-0 flex items-center justify-between rounded-2xl bg-sunk px-5 text-sm font-semibold"><span>{onFix && t("Fix", "ठीक करें")}</span><span>{onLater && t("Later", "बाद में")}</span></div>
      <m.div
        layout
        drag="x"
        dragDirectionLock
        dragSnapToOrigin
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: onLater ? 0.6 : 0.05, right: onFix ? 0.6 : 0.05 }}
        onDragEnd={(_, info) => { if (info.offset.x > FAR) onFix?.(); else if (info.offset.x < -FAR) onLater?.(); }}
        className="panel relative touch-pan-y"
      >
        <p className="mb-3 flex gap-2 text-lg font-semibold"><Icon name={issue.severity === "blocker" ? "gap" : "question"} className={`mt-0.5 size-6 ${issue.severity === "blocker" ? "text-alert" : "text-amber-ink"}`} />{pick(issue.message)}</p>
        {children}
        {onLater && <button className="btn btn-ghost mt-2 w-full" onClick={onLater}>{t("Later", "बाद में")}</button>}
      </m.div>
    </li>
  );
}
