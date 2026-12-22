import type { ReactNode } from "react";
import { useText } from "../lib/prefs";

export function Loading({ label }: { label?: string }) {
  const t = useText();
  return <p role="status" className="py-16 text-center text-muted">{label ?? t("Loading…", "लोड हो रहा है…")}</p>;
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useText();
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="rounded-2xl bg-alert-wash p-4 text-alert">
      <p>{message}</p>
      {onRetry && <button className="btn btn-quiet mt-3" onClick={onRetry}>{t("Try again", "फिर कोशिश करें")}</button>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-line px-6 py-12 text-center">
      <h2 className="text-xl">{title}</h2>
      <div className="mx-auto mt-2 max-w-prose text-muted">{children}</div>
    </div>
  );
}
