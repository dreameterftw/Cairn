import type { AuditEvent, AuditReport } from "../../lib/review";
import type { Fact, Issue, Trust } from "../../lib/types";

/** Made-up data for the style guide only. */
const both = (en: string, hi = en) => ({ en, hi });

const fact = (field: string, label: string, display: string | null, trust: Trust, evidence: Fact["evidence"]): Fact => ({
  field, label: both(label), type: "number", value: display ? 12 : null, unit: "m", display: display ? both(display) : null, trust, trust_reasons: [], reason_codes: [], options: [],
  confirmed: trust === "verified", evidence, history: [], cannot_provide: null, required: true, changed_since_return: false,
});

export const FACTS: Fact[] = [
  fact("length", "Length", "12 m", "verified", [{ type: "audio", ref_id: "a", quote: "length barah meter", region: null, t_start: 4, t_end: 6 }]),
  fact("crew", "Crew", "15", "needs_confirmation", [{ type: "text", ref_id: "b", quote: "crew 15", region: null, t_start: null, t_end: null }]),
  fact("depth", "Depth", null, "unresolved", []),
];

export const ISSUES: Issue[] = [
  { id: "1", code: "missing", severity: "blocker", field: "depth", message: both("Depth is missing", "गहराई नहीं है"), fix: { action: "say_again", label: both("Say it now", "अभी बताएँ") } },
  { id: "2", code: "sounds_alike", severity: "warning", field: "crew", message: both("15 can sound like 50", "15 सुनने में 50 जैसा लगता है"), fix: { action: "confirm", label: both("Confirm", "पुष्टि करें") } },
];

export const EVENTS: AuditEvent[] = ["session_started", "turn", "value_captured", "confirmed", "submitted"].map((type, i) => ({
  seq: i + 1, at: "2026-12-01T09:00:00+00:00", type, payload: {}, prev_hash: "", hash: `${"3f9a1c7be20d".slice(i)}${"3f9a1c7be20d".slice(0, i)}`,
}));

export const INTACT: AuditReport = { intact: true, events: 5, head: EVENTS[4].hash, broken_at: null, reason: null, matches_record: true, files_ok: true };
export const BROKEN: AuditReport = { ...INTACT, intact: false, broken_at: 3, reason: "Event 3 was changed after it was recorded" };
