/** Shapes returned by the API. They mirror apps/api/cairn/models.py and service.py. */
export interface Bilingual { en: string; hi: string }
export type Value = number | boolean | string;
export type Trust = "verified" | "needs_confirmation" | "unresolved";
export type TrustCounts = Partial<Record<Trust, number>>;
export type RecordStatus = "complete" | "incomplete" | "inconsistent" | "needs_expert_review";
export type SessionStatus = "IN_PROGRESS" | "SUBMITTED" | "RETURNED" | "ACCEPTED_FOR_RECORD";
export type StepStatus = "PENDING" | "CAPTURED" | "NEEDS_CONFIRMATION" | "BLOCKED" | "COMPLETE";
export type SpeechLang = "en" | "hi" | "hinglish";

export interface FieldSpec {
  key: string;
  label: Bilingual;
  type: "number" | "text" | "enum" | "bool" | "date" | "photo";
  unit: string | null;
  required: boolean;
  options: { value: string; label: Bilingual }[];
  evidence_required: "audio" | "photo" | "either" | "none";
  capture_hint: Bilingual | null;
}
export interface Pack {
  id: string;
  title: Bilingual;
  description: Bilingual;
  synthetic_notice: string | null;
  steps: { id: string; title: Bilingual; prompts: Bilingual; fields: FieldSpec[] }[];
}
export interface PackSummary {
  id: string;
  title: Bilingual;
  description: Bilingual;
  synthetic_notice: string | null;
  languages: SpeechLang[];
  steps: number;
  imported: boolean;
}
export interface Evidence {
  type: "audio" | "text" | "photo" | "form" | "ocr";
  ref_id: string;
  quote: string | null;
  region: [number, number, number, number] | null;
  t_start: number | null;
  t_end: number | null;
}
export interface Observation {
  id: string;
  value: Value;
  source: "voice" | "typed" | "form" | "ocr" | "photo";
  evidence: Evidence;
  at: string;
  active: boolean;
  dropped: string | null;
}
export interface Fact {
  field: string;
  label: Bilingual;
  type: FieldSpec["type"];
  value: Value | null;
  unit: string | null;
  display: Bilingual | null;
  trust: Trust;
  trust_reasons: Bilingual[];
  reason_codes: string[];
  options: Value[];
  confirmed: boolean;
  evidence: Evidence[];
  history: Observation[];
  cannot_provide: string | null;
  required: boolean;
  changed_since_return: boolean;
}
export interface Issue {
  id: string;
  code: string;
  severity: "blocker" | "warning";
  field: string | null;
  message: Bilingual;
  fix: { action: "say_again" | "confirm" | "choose" | "take_photo" | "blur_faces" | "wait_expert"; label: Bilingual };
}
export interface Prompt {
  kind: "ask" | "confirm" | "choose" | "photo" | "done";
  step_id: string | null;
  fields: string[];
  text: Bilingual;
  options: Value[];
  hint: Bilingual | null;
}
export interface Turn {
  id: string;
  source: "voice" | "typed" | "form";
  text: string;
  language: string | null;
  confidence: number | null;
  segments: { start: number; end: number; text: string; conf: number }[];
  quality: { verdict: string; snr_db: number | null; seconds: number | null } | null;
  provider: string | null;
  synthetic: boolean;
  audio_kept: boolean;
  at: string;
}
export interface Photo {
  id: string;
  field: string;
  sha256: string;
  width: number;
  height: number;
  sharpness: number;
  brightness: number;
  faces: number;
  faces_blurred: boolean;
  taken_at: string | null;
  gps: [number, number] | null;
  problems: string[];
  accepted: boolean;
  replaced: boolean;
  ocr: { text: string; conf: number; region: [number, number, number, number] }[] | null;
  at: string;
}
export interface Ticket {
  id: string;
  question: string;
  category: string;
  escalate_to: string;
  urgent: boolean;
  refusal: Bilingual;
  context: string;
  evidence_refs: string[];
  status: "open" | "resolved";
  answer: string | null;
  answered_by: string | null;
  at: string;
  resolved_at: string | null;
}
export interface Session {
  id: string;
  status: SessionStatus;
  lang: SpeechLang;
  synthetic: boolean;
  keep_audio: boolean;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  pack: Pack;
  steps: { id: string; title: Bilingual; status: StepStatus }[];
  facts: Fact[];
  issues: Issue[];
  prompt: Prompt;
  record_status: RecordStatus;
  turns: Turn[];
  photos: Photo[];
  tickets: Ticket[];
  comments: { author: "reviewer" | "worker"; text: string; fields: string[]; at: string }[];
  returned_fields: string[];
  decision_note: string | null;
  audit_head: string;
  reply: { kind: "captured" | "repeat" | "refused" | "confirmed" | "info" | "photo_rejected"; text: Bilingual } | null;
}
export interface Health { asr: string; asr_ready: boolean; llm: boolean; ocr: boolean; review_locked: boolean }
