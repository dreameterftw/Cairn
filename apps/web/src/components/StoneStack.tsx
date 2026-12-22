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

function look(state: StoneState, index: number) {
  if (state === "confirm") return { fill: "var(--amber)", color: "#2a2724" };
  if (state === "open")
    return { fill: "transparent", color: "var(--ink)", stroke: "var(--muted)", dash: "5 5" };
  return { fill: index % 2 ? "var(--stone-b)" : "var(--stone-a)", color: "var(--stone-ink)" };
}

/** The cairn: items are given in task order and stack from the ground up. */
export function StoneStack({ items, compact = false }: { items: StoneItem[]; compact?: boolean }) {
  const step = Math.min(9, 48 / Math.max(items.length, 1));
  return (
    <ol className="flex flex-col-reverse items-center" role="list">
      {items.map((item, i) => {
        const style = look(item.state, i);
        return (
          <li
            key={item.id}
            className={`settle relative grid place-items-center text-center ${compact ? "h-4 -my-px" : "min-h-17 -my-0.5"}`}
            style={{
              width: `${100 - i * step}%`,
              left: `${SHIFT[i % SHIFT.length]}%`,
              color: style.color,
              animationDelay: `${i * 90}ms`,
            }}
          >
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
              <path
                d={SHAPES[i % SHAPES.length]}
                fill={style.fill}
                stroke={style.stroke}
                strokeWidth={style.stroke ? 2 : 0}
                strokeDasharray={style.dash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {compact ? (
              <span className="sr-only">{`${item.label}: ${item.detail ?? item.state}`}</span>
            ) : (
              <span className="relative px-6 py-2 leading-tight">
                <span className="block font-semibold">{item.label}</span>
                {item.detail && <span className="block text-sm">{item.detail}</span>}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
