import type { Health, Issue, PackSummary, Session, SpeechLang, Value } from "./types";

export const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api";

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly issues: Issue[] = []) {
    super(message);
  }
}

/** The phone could not reach the server at all. */
export class OfflineError extends Error {}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, init);
  } catch {
    throw new OfflineError("No connection to the server");
  }
  const body = await response.json().catch(() => null);
  if (response.ok && body !== null) return body as T;
  if (body === null && response.status >= 500) throw new OfflineError("The server is not answering");
  const detail = typeof body?.detail === "string" ? body.detail : "Something in that request was not accepted";
  throw new ApiError(detail, response.status, body?.issues);
}

/** Sends a recording and reports words as they are recognised. Resolves with the updated record. */
async function streamTurn(path: string, form: FormData, onPart?: (text: string) => void): Promise<Session> {
  const lost = () => new OfflineError("No connection to the server");
  const response = await fetch(`${API}${path}`, { method: "POST", body: form }).catch(() => { throw lost(); });
  if (!response.ok || !response.body) throw response.status >= 500 ? lost() : new ApiError("The recording was not accepted", response.status);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (let waiting = ""; ;) {
      const { value, done } = await reader.read().catch(() => { throw lost(); });
      if (done) throw lost();
      const blocks = (waiting + value).split("\n\n");
      waiting = blocks.pop() ?? "";
      for (const block of blocks) {
        const [, name, data] = /^event: (\w+)\ndata: (.*)$/s.exec(block) ?? [];
        if (name === "part") onPart?.((JSON.parse(data) as { text: string }).text);
        if (name === "session") return JSON.parse(data) as Session;
        if (name === "failed") { const { detail, status } = JSON.parse(data) as { detail: string; status: number }; throw new ApiError(detail, status); }
      }
    }
  } finally {
    // The result has arrived, so let the connection go.
    void reader.cancel().catch(() => undefined);
  }
}

/** For files. Errors read the same way as in `request`. */
export async function requestFile(path: string, init: RequestInit = {}): Promise<Blob> {
  const response = await fetch(`${API}${path}`, init).catch(() => { throw new OfflineError("No connection to the server"); });
  if (!response.ok) throw new ApiError("The file could not be made", response.status);
  return response.blob();
}

export const postJson = <T>(path: string, body: unknown, headers: Record<string, string> = {}) =>
  request<T>(path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

/** Everything a worker can do to a record. Plain data, so it can wait in the offline queue. */
export type Action =
  | { kind: "text"; text: string; focus?: string[]; replace?: boolean }
  | { kind: "audio"; audio: Blob; focus?: string[]; replace?: boolean }
  | { kind: "photo"; field: string; photo: Blob }
  | { kind: "confirm"; fields: string[]; action: "yes" | "no" | "choose"; value?: Value }
  | { kind: "form"; values: Record<string, string> }
  | { kind: "ask"; question: string; urgent?: boolean }
  | { kind: "skip"; field: string; reason: string }
  | { kind: "blur"; photoId: string };

export function sendAction(sessionId: string, action: Action, requestId: string, onPart?: (text: string) => void): Promise<Session> {
  const base = `/sessions/${sessionId}`;
  switch (action.kind) {
    case "text":
    case "audio": {
      const form = new FormData();
      if (action.kind === "text") form.set("text", action.text);
      else form.set("audio", action.audio, "speech.wav");
      action.focus?.forEach((f) => form.append("focus", f));
      if (action.replace) form.set("replace", "true");
      form.set("request_id", requestId);
      return action.kind === "audio" ? streamTurn(`${base}/turn/stream`, form, onPart) : request(`${base}/turn`, { method: "POST", body: form });
    }
    case "photo": {
      const form = new FormData();
      form.set("field", action.field);
      form.set("photo", action.photo, "photo.jpg");
      form.set("request_id", requestId);
      return request(`${base}/evidence`, { method: "POST", body: form });
    }
    case "confirm":
      return postJson(`${base}/confirm`, { fields: action.fields, action: action.action, value: action.value, request_id: requestId });
    case "form":
      return postJson(`${base}/form`, { values: action.values, request_id: requestId });
    case "ask":
      return postJson(`${base}/ask`, { question: action.question, urgent: action.urgent ?? false, request_id: requestId });
    case "skip":
      return postJson(`${base}/skip`, { field: action.field, reason: action.reason });
    case "blur":
      return postJson(`${base}/photos/${action.photoId}/blur-faces`, {});
  }
}

export const api = {
  health: () => request<Health>("/health"),
  packs: () => request<PackSummary[]>("/packs"),
  session: (id: string) => request<Session>(`/sessions/${id}`),
  start: (body: { pack_id: string; lang: SpeechLang; keep_audio: boolean; synthetic?: boolean }) =>
    postJson<Session>("/sessions", body),
  submit: (id: string, acknowledge_gaps: boolean) => postJson<Session>(`/sessions/${id}/submit`, { acknowledge_gaps }),
  photoUrl: (sessionId: string, photoId: string) => `${API}/sessions/${sessionId}/photos/${photoId}`,
  proofUrl: (sessionId: string) => `${API}/sessions/${sessionId}/proof`,
  audioUrl: (sessionId: string, turnId: string) => `${API}/sessions/${sessionId}/audio/${turnId}`,
};
