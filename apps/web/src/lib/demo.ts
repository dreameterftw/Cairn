import { API, api, ApiError, request, sendAction, type Action } from "./api";
import type { Bilingual, Session, SpeechLang, Value } from "./types";

export interface Check { path: string; equals?: unknown; contains?: unknown; means: Bilingual }
export interface Step {
  do: "audio" | "text" | "photo" | "form" | "confirm" | "choose" | "ask" | "submit";
  note: Bilingual;
  expect: Check[];
  file?: string;
  field?: string;
  text?: string;
  question?: string;
  values?: Record<string, string>;
  fields?: string[];
  focus?: string[];
  value?: Value;
}
export interface Scenario { id: string; pack: string; lang: SpeechLang; title: Bilingual; steps: Step[] }
export interface Outcome { check: Check; actual: unknown; passed: boolean }
export interface StepResult { step: Step; outcomes: Outcome[]; reply: Bilingual | null }

/** Reads a check path such as "fact.length.value" from a record. Mirrors tests/test_scenarios.py. */
export function lookUp(session: Session, path: string): unknown {
  const [head, name, attribute] = path.split(".");
  if (head === "fact") return session.facts.find((f) => f.field === name)?.[attribute as keyof Session["facts"][number]];
  if (head === "reply") return session.reply?.[name as "kind"];
  if (head === "issue") return session.issues.some((i) => i.code === name);
  if (head === "tickets") return session.tickets.length;
  return session[head as keyof Session];
}

export function judge(session: Session, check: Check): Outcome {
  const actual = lookUp(session, check.path) ?? null;
  const passed = "contains" in check ? Array.isArray(actual) && actual.includes(check.contains) : actual === check.equals;
  return { check, actual, passed };
}

const files = new Map<string, Promise<Blob>>();

/** Downloads now and then stop half way, so a slow one is dropped and tried again. */
async function download(path: string, triesLeft = 2): Promise<Blob> {
  try {
    const response = await fetch(`${API}/demo/files/${path}`, { signal: AbortSignal.timeout(triesLeft ? 4000 : 60_000) });
    if (!response.ok) throw new Error(`Demo file ${path} is missing`);
    return new Blob([await response.arrayBuffer()], { type: response.headers.get("Content-Type") ?? "" });
  } catch (error) {
    if (!triesLeft) throw error;
    return download(path, triesLeft - 1);
  }
}

/** Each file is downloaded once and shared with the page. */
export function demoFile(folder: "audio" | "photos", name: string): Promise<Blob> {
  const path = `${folder}/${name}`;
  const known = files.get(path) ?? download(path);
  files.set(path, known);
  known.catch(() => files.delete(path));
  return known;
}

async function toAction(step: Step): Promise<Action> {
  switch (step.do) {
    case "audio": return { kind: "audio", audio: await demoFile("audio", step.file!), focus: step.focus };
    case "photo": return { kind: "photo", field: step.field!, photo: await demoFile("photos", step.file!) };
    case "form": return { kind: "form", values: step.values! };
    case "confirm": return { kind: "confirm", fields: step.fields!, action: "yes" };
    case "choose": return { kind: "confirm", fields: step.fields!, action: "choose", value: step.value };
    case "ask": return { kind: "ask", question: step.question! };
    default: return { kind: "text", text: step.text!, focus: step.focus };
  }
}

async function perform(id: string, step: Step): Promise<Session> {
  if (step.do !== "submit") return sendAction(id, await toAction(step), crypto.randomUUID());
  try {
    return await api.submit(id, false);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return api.session(id);
    throw error;
  }
}

export const scenarios = () => request<Scenario[]>("/demo/scenarios");

/** Runs one scenario through the same API the worker app uses. */
export async function runScenario(scenario: Scenario, onStep: (result: StepResult) => void): Promise<string> {
  const { id } = await api.start({ pack_id: scenario.pack, lang: scenario.lang, keep_audio: false, synthetic: true });
  for (const step of scenario.steps) {
    const session = await perform(id, step);
    onStep({ step, outcomes: step.expect.map((c) => judge(session, c)), reply: session.reply?.text ?? null });
  }
  return id;
}
