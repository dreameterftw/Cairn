import { useState } from "react";
import type { Action } from "../../lib/api";
import { useText } from "../../lib/prefs";
import { Icon } from "../Icon";
import { Sheet } from "../Sheet";
import { useOnline } from "./WorkerShell";

/** Always on screen while a job is open. One tap opens it, a second tap sends an urgent report. */
export function DangerButton({ act }: { act: (a: Action) => void }) {
  const t = useText();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const report = (question: string) => { act({ kind: "ask", question, urgent: true }); setOpen(false); setText(""); };
  const common = [
    t("Something may fall or collapse", "कुछ गिर या ढह सकता है"),
    t("Someone is hurt", "किसी को चोट लगी है"),
    t("Fire, smoke or gas smell", "आग, धुआँ या गैस की बदबू"),
    t("Bare electric wire", "बिजली का खुला तार"),
  ];
  return (
    <>
      <button className="flex min-h-11 items-center gap-1 rounded-full border border-vermilion bg-alert-wash px-3 text-sm font-semibold text-alert" onClick={() => setOpen(true)}><Icon name="alert" className="size-5" />{t("Danger", "ख़तरा")}</button>
      {open && (
        <Sheet title={t("Report danger", "ख़तरा बताएँ")} onClose={() => setOpen(false)}>
          <p className="text-lg">{t("If anyone is in danger, move away and call first. Cairn does not call anyone for you.", "किसी को ख़तरा हो तो पहले दूर हटें और कॉल करें। Cairn आपकी तरफ़ से किसी को कॉल नहीं करता।")}</p>
          <a className="btn mt-4 min-h-16 w-full bg-[#9c301c] text-xl text-white" href="tel:112">{t("Call 112", "112 पर कॉल करें")}</a>
          <h3 className="mb-2 mt-6 text-xl">{t("Then tell the office", "फिर दफ़्तर को बताएँ")}</h3>
          <div className="grid gap-2">{common.map((c) => <button key={c} className="btn btn-quiet justify-start rounded-2xl text-left" onClick={() => report(c)}>{c}</button>)}</div>
          <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (text.trim()) report(text); }}>
            <label><span className="font-semibold">{t("Something else", "कुछ और")}</span><textarea className="field mt-1" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></label>
            <button className="btn btn-primary mt-3 w-full" disabled={!text.trim()}>{t("Send as urgent", "ज़रूरी बताकर भेजें")}</button>
          </form>
          {!online && <p className="mt-4 font-semibold text-alert">{t("You are offline. This report will wait on your phone, so please call.", "आप ऑफ़लाइन हैं। यह सूचना फ़ोन में रुकी रहेगी, इसलिए कॉल ज़रूर करें।")}</p>}
        </Sheet>
      )}
    </>
  );
}
