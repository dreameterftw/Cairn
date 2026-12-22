import * as m from "motion/react-m";
import { useText } from "../lib/prefs";
import { Icon } from "./Icon";

export type StoneState = "verified" | "confirm" | "open";
export interface StoneItem {
  id: string;
  label: string;
  detail?: string;
  state: StoneState;
}

const SHAPES = [
  "M6 34C2 16 28 5 98 4s98 9 97 29c-1 17-28 23-98 23S10 52 6 34Z",
  "M4 28C6 10 40 3 108 5s90 13 87 29c-3 15-34 21-101 21S2 46 4 28Z",
  "M5 37C1 19 24 8 80 4s112 7 115 25-22 27-92 27S9 54 5 37Z",
];
const SHIFT = [0, -2.5, 2, -1.5, 3, -1, 1.5];

const LOOK = {
  verified: { fill: "var(--ok)", stroke: "none", icon: "check", dash: undefined },
  confirm: { fill: "var(--amber)", stroke: "none", icon: "question", dash: undefined },
  open: { fill: "transparent", stroke: "var(--vermilion)", icon: "gap", dash: "5 5" },
} as const;

/** Drops each stone from above, with a slight wobble as it settles. */
const drop = (index: number) => ({
  initial: { y: -48, opacity: 0, rotate: index % 2 ? 5 : -5 },
  animate: { y: 0, opacity: 1, rotate: 0 },
  transition: { type: "spring", stiffness: 320, damping: 17, delay: Math.min(index * 0.07, 0.6) },
}) as const;

/** The cairn: items are given in task order and stack from the ground up. */
export function StoneStack({ items, compact = false, large = false }: { items: StoneItem[]; compact?: boolean; /** Taller stones without words. */ large?: boolean }) {
  const t = useText();
  const step = Math.min(9, 48 / Math.max(items.length, 1));
  const complete = items.length > 0 && items.every((i) => i.state === "verified");
  const words = { verified: t("verified", "सत्यापित"), confirm: t("needs confirmation", "पुष्टि बाकी"), open: t("open", "बाकी") };
  return (
    <ol key={String(complete)} className={`flex flex-col-reverse items-center ${complete ? "glow" : ""}`} role="list">
      {items.map((item, i) => {
        const look = LOOK[item.state];
        return (
          <m.li
            key={`${item.id}-${item.state}`}
            {...drop(i)}
            className={`relative grid place-items-center text-center ${compact ? (large ? "h-7 -my-0.5" : "h-2.5 -my-px") : "min-h-16 -my-0.5"} ${item.state === "open" ? "text-ink" : item.state === "verified" ? "text-[#06140f]" : "text-umber"}`}
            style={{ width: `${100 - i * step}%`, left: `${SHIFT[i % SHIFT.length]}%` }}
          >
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
              <path d={SHAPES[i % SHAPES.length]} fill={look.fill} stroke={look.stroke} strokeWidth={compact ? 1.5 : 2} strokeDasharray={compact ? "3 2" : look.dash} vectorEffect="non-scaling-stroke" />
            </svg>
            {compact ? (
              <span className="sr-only">{`${item.label}: ${words[item.state]}`}</span>
            ) : (
              <span className="relative px-6 py-2 leading-tight">
                <span className="flex items-center justify-center gap-1.5 font-semibold"><Icon name={look.icon} className="size-4" />{item.label}</span>
                {item.detail && <span className="block text-sm">{item.detail}</span>}
              </span>
            )}
          </m.li>
        );
      })}
    </ol>
  );
}
