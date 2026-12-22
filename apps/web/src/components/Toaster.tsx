import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useText } from "../lib/prefs";
import { useToasts } from "../lib/toast";

export function Toaster() {
  const t = useText();
  const { items, close } = useToasts();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 grid justify-items-center gap-2 px-4 print:hidden">
      <AnimatePresence>
        {items.map((x) => (
          <m.div key={x.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-full bg-ink py-1.5 pl-5 pr-2 text-ground shadow-soft">
            <span>{x.text}</span>
            {x.undo ? <button className="min-h-10 rounded-full px-4 font-semibold underline underline-offset-4" onClick={() => { x.undo?.(); close(x.id); }}>{t("Undo", "वापस लाएँ")}</button> : <span className="pr-3" />}
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
