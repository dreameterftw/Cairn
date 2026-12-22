import { useText } from "../lib/prefs";

const LEAST = 280;
const MOST = 640;
const STEP = 24;

/** The bar between two panes. Drag it, or use the arrow keys. */
export function Splitter({ width, onWidth }: { width: number; onWidth: (px: number) => void }) {
  const t = useText();
  const set = (px: number) => onWidth(Math.max(LEAST, Math.min(MOST, px)));
  return (
    <div
      role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t("Resize the list", "सूची का आकार बदलें")} aria-valuenow={width} aria-valuemin={LEAST} aria-valuemax={MOST}
      className="group hidden w-5 cursor-col-resize touch-none self-stretch lg:block"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) set(e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left - 10); }}
      onKeyDown={(e) => { const by = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key]; if (by) { e.preventDefault(); set(width + by); } }}
    ><span aria-hidden className="mx-auto block h-full w-px bg-line group-hover:bg-muted" /></div>
  );
}
