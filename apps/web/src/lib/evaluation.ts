export type Share = { right: number; expected: number; accuracy: number | null; wrong_values: number };
export type Refusal = { caught: number; should_refuse: number; recall: number | null; false_refusals: number; plain_reports: number; precision: number | null };
type Parser = { right: number; total: number; accuracy: number | null };
type Contradictions = { found: number; total: number; recall: number | null; false_alarms: number; agreeing_cases: number };

export type EvalSet = {
  cases: number;
  extraction: Share;
  parser: Parser;
  contradictions: Contradictions;
  refusal: Refusal;
  baseline: Share;
  failures: { id: string; say: string; problem: string }[];
};

export type SpeechScore = { clips: number; word_error_rate: number; values_right: number; values_expected: number; wrong_values: number; median_seconds: number };
export type SpeechRun = { about: string; model: string; languages: Record<string, SpeechScore> };

export type EvalResults = {
  ran_at: string;
  machine: string;
  latency_ms: { requests: number; median: number; p95: number };
  speech: Record<string, SpeechRun>;
  blind_rounds: { round: string; cases: number; values: Share; refusal: Refusal; parser: Parser }[];
  development: EvalSet;
  holdout: EvalSet;
};

export const percent = (value: number | null) => (value === null ? "n/a" : `${Math.round(value * 100)}%`);
