import type { Action } from "../../lib/api";
import { fieldSpec, showValue } from "../../lib/format";
import { usePrefs, useText } from "../../lib/prefs";
import type { Prompt, Session } from "../../lib/types";
import { Icon } from "../Icon";
import { PhotoButton } from "./PhotoButton";

/** The big answer buttons that belong to the current question. */
export function PromptActions({ session, prompt, busy, act }: { session: Session; prompt: Prompt; busy: boolean; act: (a: Action) => void }) {
  const t = useText();
  const lang = usePrefs((s) => s.lang);
  const { fields } = prompt;
  if (prompt.kind === "confirm") {
    return (
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-primary min-h-18 text-xl" disabled={busy} onClick={() => act({ kind: "confirm", fields, action: "yes" })}><Icon name="check" />{t("Yes", "हाँ")}</button>
        <button className="btn btn-quiet min-h-18 text-xl" disabled={busy} onClick={() => act({ kind: "confirm", fields, action: "no" })}><Icon name="close" />{t("No", "नहीं")}</button>
      </div>
    );
  }
  if (prompt.kind === "choose") {
    const spec = fieldSpec(session, fields[0]);
    return (
      <div className="grid grid-cols-2 gap-3">
        {prompt.options.map((value) => (
          <button key={String(value)} className="btn btn-primary min-h-18 text-2xl" disabled={busy} onClick={() => act({ kind: "confirm", fields, action: "choose", value })}>{showValue(value, spec, lang)}</button>
        ))}
        <button className="btn btn-quiet col-span-2" disabled={busy} onClick={() => act({ kind: "confirm", fields, action: "no" })}>{t("None of these", "इनमें से कोई नहीं")}</button>
      </div>
    );
  }
  if (prompt.kind === "photo") {
    return <PhotoButton primary label={t("Take photo", "फ़ोटो लें")} disabled={busy} onPhoto={(photo) => act({ kind: "photo", field: fields[0], photo })} />;
  }
  return null;
}
