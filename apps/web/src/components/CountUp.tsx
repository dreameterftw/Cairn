import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/** Counts up to a real figure once it scrolls into view. The final number is always in the page. */
export function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const still = useReducedMotion();
  const digits = Number.isInteger(to) ? 0 : 1;
  useEffect(() => {
    const node = ref.current;
    if (!node || !seen || still) return;
    const run = animate(0, to, { duration: 0.9, ease: "easeOut", onUpdate: (v) => { node.textContent = v.toFixed(digits) + suffix; } });
    return () => { run.stop(); node.textContent = to.toFixed(digits) + suffix; };
  }, [seen, still, to, digits, suffix]);
  return <span ref={ref}>{to.toFixed(digits) + suffix}</span>;
}
