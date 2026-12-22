import { useState } from "react";
import { useText } from "../../lib/prefs";

/** Typing without opening a sheet, for people at a keyboard. */
export function TypeBar({ disabled, onSend }: { disabled: boolean; onSend: (text: string) => void }) {
  const t = useText();
  const [text, setText] = useState("");
  return (
    <form className="mt-3 hidden gap-2 lg:flex" onSubmit={(e) => { e.preventDefault(); onSend(text.trim()); setText(""); }}>
      <input className="field min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Type your answer", "अपना जवाब लिखें")} placeholder={t("Or type your answer here", "या अपना जवाब यहाँ लिखें")} />
      <button className="btn btn-dark" disabled={disabled || !text.trim()}>{t("Send", "भेजें")}</button>
    </form>
  );
}
