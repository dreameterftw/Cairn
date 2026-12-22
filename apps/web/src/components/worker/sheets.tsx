import { useEffect, useState, type FormEvent } from "react";
import type { Action } from "../../lib/api";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import type { Session } from "../../lib/types";
import { Sheet } from "../Sheet";

interface Props { session: Session; onClose: () => void; act: (a: Action) => void }

export function TypeSheet({ title, onClose, onSend }: { title: string; onClose: () => void; onSend: (text: string) => void }) {
  const t = useText();
  const [text, setText] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); if (text.trim()) onSend(text); };
  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={send}>
        <label className="block">
          <span className="text-muted">{t("Type it the way you would say it. Hindi, English or both.", "जैसे बोलते हैं वैसे ही लिखें। हिंदी, अंग्रेज़ी या दोनों।")}</span>
          <textarea autoFocus className="field mt-2" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} placeholder="length 12 meter, width teen meter" />
        </label>
        <button className="btn btn-primary mt-4 w-full text-lg" disabled={!text.trim()}>{t("Send", "भेजें")}</button>
      </form>
    </Sheet>
  );
}

export function AskSheet({ onClose, act }: Props) {
  const t = useText();
  const [question, setQuestion] = useState("");
  return (
    <Sheet title={t("Ask the expert", "विशेषज्ञ से पूछें")} onClose={onClose}>
      <p>{t("Cairn does not answer questions about safety, quality or permission. It sends them to the right person with what you have recorded.", "सुरक्षा, गुणवत्ता या अनुमति के सवालों का जवाब Cairn नहीं देता। वह सवाल और आपका रिकॉर्ड सही व्यक्ति को भेजता है।")}</p>
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); act({ kind: "ask", question }); onClose(); }}>
        <label>
          <span className="font-semibold">{t("Your question", "आपका सवाल")}</span>
          <textarea autoFocus className="field mt-2" rows={3} maxLength={2000} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        <button className="btn btn-primary mt-4 w-full text-lg" disabled={!question.trim()}>{t("Send to the expert", "विशेषज्ञ को भेजें")}</button>
      </form>
    </Sheet>
  );
}

export function SkipSheet({ session, fields, onClose, act }: Props & { fields: string[] }) {
  const t = useText();
  const pick = usePick();
  const [field, setField] = useState(fields[0]);
  const [other, setOther] = useState("");
  const reasons = [
    t("I cannot reach it", "वहाँ तक नहीं पहुँच सकता"),
    t("I do not have the tool", "मेरे पास औज़ार नहीं है"),
    t("Not ready yet", "अभी तैयार नहीं है"),
    t("Someone else has this", "यह किसी और के पास है"),
  ];
  const skip = (reason: string) => { act({ kind: "skip", field, reason }); onClose(); };
  return (
    <Sheet title={t("I can't get this", "यह नहीं मिल सकता")} onClose={onClose}>
      <p>{t("That is fine. Never guess a value. It will show as open in the report.", "कोई बात नहीं। अंदाज़े से न बताएँ। रिपोर्ट में यह बाकी दिखेगा।")}</p>
      {fields.length > 1 && (
        <label className="mt-4 block">
          <span className="font-semibold">{t("Which item?", "कौन सी चीज़?")}</span>
          <select className="field mt-2" value={field} onChange={(e) => setField(e.target.value)}>
            {fields.map((f) => { const fact = session.facts.find((x) => x.field === f); return <option key={f} value={f}>{fact ? pick(fact.label) : f}</option>; })}
          </select>
        </label>
      )}
      <div className="mt-4 grid gap-3">{reasons.map((r) => <button key={r} className="btn btn-quiet justify-start" onClick={() => skip(r)}>{r}</button>)}</div>
      <form className="mt-4 flex gap-3" onSubmit={(e) => { e.preventDefault(); if (other.trim()) skip(other.trim()); }}>
        <input className="field" maxLength={200} aria-label={t("Another reason", "कोई और कारण")} placeholder={t("Another reason", "कोई और कारण")} value={other} onChange={(e) => setOther(e.target.value)} />
        <button className="btn btn-dark" disabled={!other.trim()}>{t("Save", "सहेजें")}</button>
      </form>
    </Sheet>
  );
}

export function FormSheet({ session, onClose, act }: Props) {
  const t = useText();
  const pick = usePick();
  const [values, setValues] = useState<Record<string, string>>({});
  const fields = session.pack.steps.flatMap((s) => s.fields).filter((f) => f.type !== "photo");
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
  return (
    <Sheet title={t("Copy from a paper form", "काग़ज़ के फ़ॉर्म से लिखें")} onClose={onClose}>
      <p>{t("Enter only what is written on the form or plan sheet. Cairn compares it with what you said.", "फ़ॉर्म या प्लान शीट पर जो लिखा है वही भरें। Cairn उसे आपकी बात से मिलाएगा।")}</p>
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act({ kind: "form", values: filled }); onClose(); }}>
        {fields.map((f) => (
          <label key={f.key} className="block">
            <span className="font-semibold">{pick(f.label)}{f.unit && ` (${f.unit})`}</span>
            <input className="field mt-1" maxLength={200} value={values[f.key] ?? ""} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
          </label>
        ))}
        <button className="btn btn-primary w-full text-lg" disabled={!Object.keys(filled).length}>{t("Add these values", "ये आँकड़े जोड़ें")}</button>
      </form>
    </Sheet>
  );
}

export function DataHeld({ session }: { session: Session }) {
  const t = useText();
  const kept = session.turns.filter((x) => x.audio_kept).length;
  const located = session.photos.filter((p) => p.gps).length;
  const rows = [
    [t("Recordings", "रिकॉर्डिंग"), kept ? `${kept}` : t("None. Deleted after writing down", "कोई नहीं। लिखने के बाद मिटा दीं")],
    [t("Written words", "लिखे हुए शब्द"), `${session.turns.length}`],
    [t("Photos", "फ़ोटो"), `${session.photos.filter((p) => p.accepted).length}`],
    [t("Photos with a location", "जगह वाली फ़ोटो"), `${located}`],
    [t("Your name or ID", "आपका नाम या ID"), t("Not asked for", "नहीं माँगा जाता")],
  ];
  return <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>;
}

function HandOver() {
  const t = useText();
  const [code, setCode] = useState<string>();
  useEffect(() => { void import("qrcode").then((q) => q.toDataURL(window.location.href, { margin: 2, width: 440 })).then(setCode); }, []);
  return (
    <div>
      <p className="text-muted">{t("Scan this with another phone to continue there. Anyone with this code can open the record.", "दूसरे फ़ोन से स्कैन करके वहाँ काम जारी रखें। जिसके पास यह कोड है वह रिकॉर्ड खोल सकता है।")}</p>
      {code && <img src={code} alt={t("QR code for this record", "इस रिकॉर्ड का QR कोड")} className="mx-auto mt-3 w-52 rounded-xl" />}
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span className="text-lg">{label}</span>
      <input type="checkbox" role="switch" className="size-7 accent-[var(--amber-ink)]" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function MenuSheet({ session, onClose, onForm }: { session: Session; onClose: () => void; onForm: () => void }) {
  const t = useText();
  const prefs = usePrefs();
  return (
    <Sheet title={t("Options", "विकल्प")} onClose={onClose}>
      <div className="space-y-6">
        <div>
          <Toggle label={t("Read questions aloud", "सवाल बोलकर सुनाएँ")} on={prefs.readAloud} onChange={(readAloud) => prefs.set({ readAloud })} />
          <Toggle label={t("Hands-free, listens after each question", "बिना छुए, हर सवाल के बाद सुने")} on={prefs.voiceOnly} onChange={(voiceOnly) => prefs.set({ voiceOnly })} />
          <Toggle label={t("Large text", "बड़े अक्षर")} on={prefs.largeText} onChange={(largeText) => prefs.set({ largeText })} />
          <Toggle label={t("Glove mode, bigger buttons", "दस्ताने मोड, बड़े बटन")} on={prefs.glove} onChange={(glove) => prefs.set({ glove })} />
          <Toggle label={t("High contrast", "ज़्यादा कंट्रास्ट")} on={prefs.highContrast} onChange={(highContrast) => prefs.set({ highContrast })} />
          <Toggle label={t("Quiet tones when an item is settled", "चीज़ दर्ज होने पर हल्की आवाज़")} on={prefs.sounds} onChange={(sounds) => prefs.set({ sounds })} />
          <Toggle label={t("Hindi screen", "हिंदी स्क्रीन")} on={prefs.lang === "hi"} onChange={(hi) => prefs.set({ lang: hi ? "hi" : "en" })} />
        </div>
        <button className="btn btn-quiet w-full" onClick={onForm}>{t("Copy from a paper form", "काग़ज़ के फ़ॉर्म से लिखें")}</button>
        <details><summary className="py-2 text-lg font-semibold">{t("Continue on another phone", "दूसरे फ़ोन पर जारी रखें")}</summary><HandOver /></details>
        <details><summary className="py-2 text-lg font-semibold">{t("Data we hold", "हमारे पास कौन सा डेटा है")}</summary><DataHeld session={session} /></details>
      </div>
    </Sheet>
  );
}
