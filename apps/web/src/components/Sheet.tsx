import * as m from "motion/react-m";
import { useEffect, useRef, type ReactNode } from "react";
import { useText } from "../lib/prefs";
import { Icon } from "./Icon";

/** A bottom sheet on phones and a centred dialog on larger screens. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useText();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <m.dialog
      ref={ref}
      aria-label={title}
      initial={{ y: 80 }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-0 text-ink backdrop:bg-black/60 sm:my-auto sm:rounded-3xl"
    >
      <div className="p-5 pb-8">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-2xl">{title}</h2>
          <button className="icon-btn -m-2" onClick={onClose} aria-label={t("Close", "बंद करें")}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </m.dialog>
  );
}
