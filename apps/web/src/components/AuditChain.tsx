import { useEffect, useRef } from "react";
import { useText } from "../lib/prefs";
import type { AuditEvent, AuditReport } from "../lib/review";
import { Icon } from "./Icon";

const PACE = 110;
const LONGEST = 2600;

/** The audit events as linked blocks. After a check they light up in order, up to the first bad one. */
export function AuditChain({ events, report, names, run }: { events: AuditEvent[]; report?: AuditReport; names: Record<string, string>; run: number }) {
  const t = useText();
  const list = useRef<HTMLOListElement>(null);
  const pace = Math.min(PACE, LONGEST / Math.max(events.length, 1));
  const bad = report?.broken_at ?? null;
  useEffect(() => {
    if (!bad || !run) return;
    const timer = setTimeout(() => { const row = list.current; const block = row?.children[bad - 1] as HTMLElement | undefined; if (row && block) row.scrollTo({ left: block.offsetLeft - row.clientWidth / 2, behavior: "smooth" }); }, bad * pace);
    return () => clearTimeout(timer);
  }, [bad, run, pace]);
  return (
    <ol ref={list} tabIndex={0} aria-label={t("Chain of events", "घटनाओं की कड़ी")} className="flex overflow-x-auto pb-3">
      {events.map((e, i) => {
        const state = !report ? "idle" : bad === null || e.seq < bad ? "good" : e.seq === bad ? "bad" : "cut";
        const look = { idle: "border-line bg-surface", good: "border-ok bg-ok-wash", bad: "border-vermilion bg-alert-wash text-alert", cut: "border-dashed border-muted opacity-60" }[state];
        const delay = { animationDelay: `${i * pace}ms` };
        return (
          <li key={`${e.seq}-${run}`} className="flex shrink-0 items-center">
            {i > 0 && <span aria-hidden className={`h-0.5 w-5 ${state === "good" ? "bg-ok" : state === "bad" ? "bg-vermilion" : "bg-line"} ${report ? "link-on" : ""}`} style={delay} />}
            <div className={`w-40 rounded-xl border p-3 ${look} ${report ? "link-on" : ""} ${state === "bad" ? "shake" : ""}`} style={delay}>
              <p className="flex items-center justify-between font-mono text-xs"><span>#{e.seq}</span>{state === "good" && <Icon name="check" className="size-4 text-ok-ink" />}{state === "bad" && <Icon name="alert" className="size-4" />}</p>
              <p className="mt-1 min-h-10 text-sm font-semibold leading-tight">{names[e.type] ?? e.type}</p>
              <p className="mt-1 font-mono text-xs">{e.hash.slice(0, 12)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
