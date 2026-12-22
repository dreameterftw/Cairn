import { useState } from "react";
import type { Action } from "../../lib/api";
import { usePick, useText } from "../../lib/prefs";
import { useQueue, type Queued } from "../../lib/queue";
import type { Session } from "../../lib/types";
import { useRecorder } from "../../lib/useRecorder";
import { MicButton } from "./MicButton";
import { PhotoButton } from "./PhotoButton";
import { TypeSheet } from "./sheets";

function fieldsOf(action: Action): string[] {
  if (action.kind === "photo") return [action.field];
  return action.kind === "text" || action.kind === "audio" ? (action.focus ?? []) : [];
}

function Waiting({ item }: { item: Queued }) {
  const t = useText();
  const discard = useQueue((s) => s.discard);
  const { action } = item;
  const name = action.kind === "text" ? `“${action.text}”` : action.kind === "audio" ? t("Recording", "रिकॉर्डिंग") : action.kind === "photo" ? t("Photo", "फ़ोटो") : action.kind === "ask" ? `“${action.question}”` : t("Answer", "जवाब");
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span>{name}{item.refused && <span className="block text-alert">{item.refused}</span>}</span>
      {item.refused && <button className="btn btn-quiet" onClick={() => void discard(item.id)}>{t("Remove", "हटाएँ")}</button>}
    </li>
  );
}

/** Lets the worker keep collecting without a connection. Nothing is judged until it is sent. */
export function OfflineCapture({ session, waiting, act }: { session: Session; waiting: Queued[]; act: (a: Action) => void }) {
  const t = useText();
  const pick = usePick();
  const covered = new Set(waiting.flatMap((i) => fieldsOf(i.action)));
  const steps = session.pack.steps
    .map((s) => ({ ...s, open: s.fields.filter((f) => !covered.has(f.key) && session.facts.find((x) => x.field === f.key)?.value == null && (f.required || f.type !== "photo")) }))
    .filter((s) => s.open.length);
  const [stepId, setStepId] = useState<string>();
  const [typing, setTyping] = useState(false);
  const step = steps.find((s) => s.id === stepId) ?? steps[0];
  const spoken = step?.open.filter((f) => f.type !== "photo").map((f) => f.key) ?? [];
  const photos = session.pack.steps.find((s) => s.id === step?.id)?.fields.filter((f) => (f.type === "photo" || f.evidence_required === "photo") && !session.photos.some((p) => p.field === f.key && p.accepted) && !waiting.some((w) => w.action.kind === "photo" && w.action.field === f.key)) ?? [];
  const recorder = useRecorder({ onDone: (audio) => act({ kind: "audio", audio, focus: spoken }) });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-amber-wash p-4"><p className="text-lg font-semibold">{t("Saved on this phone", "इस फ़ोन पर सहेजा गया")}</p>
        <p>{t("No connection, so nothing has been checked yet. Keep going. Cairn sends it when you are back online, and may ask you to repeat something.", "कनेक्शन नहीं है, इसलिए अभी कुछ जाँचा नहीं गया। काम जारी रखें। कनेक्शन आने पर Cairn भेज देगा और कुछ दोबारा पूछ सकता है।")}</p></div>
      {steps.length > 1 && (
        <label className="block"><span className="text-muted">{t("Record next", "अगला काम")}</span>
          <select className="field mt-1" value={step?.id} onChange={(e) => setStepId(e.target.value)}>{steps.map((s) => <option key={s.id} value={s.id}>{pick(s.title)}</option>)}</select></label>
      )}
      {step ? <h1 className="text-3xl">{pick(step.prompts)}</h1> : <h1 className="text-3xl">{t("Everything is collected. Waiting for a connection.", "सब दर्ज हो गया। कनेक्शन का इंतज़ार है।")}</h1>}
      {photos.map((f) => <PhotoButton key={f.key} primary label={pick(f.label)} onPhoto={(photo) => act({ kind: "photo", field: f.key, photo })} />)}
      {spoken.length > 0 && <><MicButton recorder={recorder} /><button className="btn btn-quiet w-full" onClick={() => setTyping(true)}>{t("Type instead", "टाइप करें")}</button></>}
      {waiting.length > 0 && <section><h2 className="text-xl">{t(`${waiting.length} waiting to send`, `${waiting.length} भेजना बाकी`)}</h2><ul className="divide-y divide-line">{waiting.map((i) => <Waiting key={i.id} item={i} />)}</ul></section>}
      {typing && step && <TypeSheet title={pick(step.prompts)} onClose={() => setTyping(false)} onSend={(text) => { act({ kind: "text", text, focus: spoken }); setTyping(false); }} />}
    </div>
  );
}
