import { useEffect, useState, type RefObject } from "react";

interface Line { d: string; end: [number, number] }

/**
 * Draws a thread from the chosen fact to its proof. It joins the elements marked
 * data-fact="<field>" and data-proof inside the container, when both are visible side by side.
 */
export function EvidenceThread({ within, fact }: { within: RefObject<HTMLElement | null>; fact: string }) {
  const [line, setLine] = useState<Line | null>(null);
  useEffect(() => {
    const root = within.current;
    if (!root) return;
    const draw = () => {
      const from = root.querySelector(`[data-fact="${fact}"]`)?.getBoundingClientRect();
      const to = root.querySelector("[data-proof]")?.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      if (!from || !to || to.left < from.right) return setLine(null);
      const [x1, y1, x2, y2] = [from.right - box.left, from.top + from.height / 2 - box.top, to.left - box.left, to.top + Math.min(to.height / 2, 24) - box.top];
      const bend = Math.max(24, (x2 - x1) / 2);
      setLine({ d: `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`, end: [x2, y2] });
    };
    const soon = requestAnimationFrame(draw);
    const watch = new ResizeObserver(draw);
    watch.observe(root);
    root.addEventListener("scroll", draw, true);
    root.addEventListener("load", draw, true);
    return () => { cancelAnimationFrame(soon); watch.disconnect(); root.removeEventListener("scroll", draw, true); root.removeEventListener("load", draw, true); };
  }, [within, fact]);
  if (!line) return null;
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
      <path key={fact} pathLength={1} d={line.d} className="thread" fill="none" stroke="var(--amber)" strokeWidth={2} />
      <circle cx={line.end[0]} cy={line.end[1]} r={4} fill="var(--amber)" />
    </svg>
  );
}
