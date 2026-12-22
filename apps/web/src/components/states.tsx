import type { ReactNode } from "react";
import { useText } from "../lib/prefs";

/** Grey shapes in the size of what is coming, so the page does not jump. */
export function Skeleton({ rows = 3, className = "h-20" }: { rows?: number; className?: string }) {
  const t = useText();
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">{t("Loading…", "लोड हो रहा है…")}</span>
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`shimmer rounded-2xl ${className}`} />)}
    </div>
  );
}

export function Loading() {
  return <div className="mx-auto w-full max-w-3xl px-5 py-10"><Skeleton rows={4} /></div>;
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useText();
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="rounded-2xl border border-vermilion bg-alert-wash p-4 text-alert">
      <p>{message}</p>
      {onRetry && <button className="btn btn-quiet mt-3" onClick={onRetry}>{t("Try again", "फिर कोशिश करें")}</button>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-muted px-6 py-12 text-center">
      <h2 className="text-xl">{title}</h2>
      <div className="mx-auto mt-2 max-w-prose text-muted">{children}</div>
    </div>
  );
}
