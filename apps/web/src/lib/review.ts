import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ApiError, postJson, request, requestFile } from "./api";
import type { Bilingual, RecordStatus, Session, SessionStatus, Ticket, TrustCounts } from "./types";

export interface QueueItem {
  id: string;
  title: Bilingual;
  status: SessionStatus;
  record_status: RecordStatus;
  synthetic: boolean;
  created_at: string;
  submitted_at: string | null;
  blockers: number;
  warnings: number;
  open_tickets: number;
  urgent: boolean;
  top_issue: Bilingual | null;
  changed_fields: number;
  trust: TrustCounts;
}
export interface EscalationItem { session_id: string; title: Bilingual; synthetic: boolean; ticket: Ticket }
export interface Decision {
  action: "accept" | "return" | "comment" | "resolve_escalation";
  note?: string;
  fields?: string[];
  ticket_id?: string;
  answered_by?: string;
}
export interface PackInsight {
  pack_id: string;
  title: Bilingual;
  records: number;
  sent: number;
  sent_back: number;
  complete: number;
  caught_on_site: number;
  median_minutes: number | null;
  fields: { field: string; label: Bilingual; missing: number; questioned: number; corrected: number }[];
}
export interface Insights { packs: PackInsight[]; expert_questions: Record<string, number>; urgent: number; median_answer_minutes: number | null; median_review_minutes: number | null }
export interface AuditEvent { seq: number; at: string; type: string; payload: Record<string, unknown>; prev_hash: string; hash: string }
export interface AuditReport {
  intact: boolean;
  events: number;
  head: string;
  broken_at: number | null;
  reason: string | null;
  matches_record: boolean;
  files_ok: boolean;
}

/** Kept for this browser tab only. */
export const usePasscode = create<{ code: string; setCode: (code: string) => void }>()(
  persist((set) => ({ code: "", setCode: (code) => set({ code }) }), {
    name: "cairn-review",
    storage: {
      getItem: (k) => JSON.parse(sessionStorage.getItem(k) ?? "null"),
      setItem: (k, v) => sessionStorage.setItem(k, JSON.stringify(v)),
      removeItem: (k) => sessionStorage.removeItem(k),
    },
  }),
);

const headers = () => ({ "X-Reviewer-Code": encodeURIComponent(usePasscode.getState().code) });

export const needsPasscode = (error: unknown) => error instanceof ApiError && error.status === 401;

export const review = {
  queue: () => request<QueueItem[]>("/review/queue", { headers: headers() }),
  escalations: () => request<EscalationItem[]>("/review/escalations", { headers: headers() }),
  insights: (demo: boolean) => request<Insights>(`/review/insights?include_demo=${demo}`, { headers: headers() }),
  exportCsv: (packId: string, demo: boolean) => requestFile(`/review/export/${packId}.csv?include_demo=${demo}`, { headers: headers() }),
  decide: (id: string, decision: Decision) => postJson<Session>(`/review/${id}/decision`, decision, headers()),
  importPack: <T,>(source: string) => postJson<T>("/packs/import", { source }, headers()),
  audit: (id: string) => request<{ events: AuditEvent[]; report: AuditReport }>(`/audit/${id}`),
  /** `alter` changes one event in a temporary copy, to show how tampering is found. Demo records only. */
  verify: (id: string, alter?: number) => request<AuditReport>(`/audit/${id}/verify${alter ? `?alter=${alter}` : ""}`),
};
