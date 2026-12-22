import type { ReactNode } from "react";
import { CountUp } from "./CountUp";

/** One figure with its label. `value` is null when nothing has been measured. */
export function BentoCard({ label, value, unit, note, tone = "plain", children }: { label: string; value: number | string | null; unit?: string; note?: string; tone?: "plain" | "alert" | "amber"; children?: ReactNode }) {
  const look = { plain: "bg-surface", alert: "bg-alert-wash text-alert", amber: "bg-amber-wash" }[tone];
  return (
    <section className={`flex min-h-32 flex-col justify-between rounded-2xl border border-line p-4 ${look}`}>
      <h2 className="text-sm font-semibold">{label}</h2>
      <div>
        <p className="display text-5xl tabular-nums">{typeof value === "number" ? <CountUp to={value} /> : (value ?? "–")}{unit && value !== null && <span className="font-mono text-base"> {unit}</span>}</p>
        {note && <p className="mt-1 text-sm">{note}</p>}
        {children}
      </div>
    </section>
  );
}
