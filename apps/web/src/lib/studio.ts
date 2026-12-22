import { postJson, request } from "./api";
import type { Bilingual, Pack, Value } from "./types";

export interface PackProblem { level: "error" | "warning"; where: string; message: string }
export interface PackReport { pack: Pack | null; problems: PackProblem[] }
export interface Rehearsal {
  lines: {
    text: string;
    readings: { field: string; label: Bilingual; display: Bilingual; quote: string }[];
    questions: { field: string; kind: string; options: Value[]; quote: string | null }[];
    refused: { category: string; escalate_to: string; refusal: Bilingual } | null;
  }[];
  broken_rules: Bilingual[];
  missing: Bilingual[];
}

export const studio = {
  source: (id: string) => request<{ source: string }>(`/packs/${id}/source`),
  validate: (source: string) => postJson<PackReport>("/packs/validate", { source }),
  draft: (checklist: string, title: string) => postJson<{ source: string }>("/packs/draft", { checklist, title }),
  rehearse: (source: string, lines: string[]) => postJson<Rehearsal>("/packs/rehearse", { source, lines }),
};
