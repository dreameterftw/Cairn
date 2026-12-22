import { useState } from "react";
import { Icon } from "../../components/Icon";
import { StoneStack } from "../../components/StoneStack";
import { usePick, useText } from "../../lib/prefs";
import type { Pack } from "../../lib/types";

/** The guided job as a worker will see it. Updates while the pack is edited. Nothing is saved. */
export function PhonePreview({ pack }: { pack: Pack }) {
  const t = useText();
  const pick = usePick();
  const [chosen, setAt] = useState(0);
  const at = Math.min(chosen, pack.steps.length - 1);
  const step = pack.steps[at];
  const kinds = { number: t("number", "संख्या"), text: t("text", "शब्द"), enum: t("choice", "विकल्प"), bool: t("yes or no", "हाँ या नहीं"), date: t("date", "तारीख़"), photo: t("photo", "फ़ोटो") };
  return (
    <div className="mx-auto w-full max-w-80 rounded-[2.5rem] border-8 border-umber bg-ground p-4 pb-3 shadow-soft">
      <div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="truncate font-semibold">{pick(pack.title)}</p><p className="font-mono text-xs text-muted">{t(`Step ${at + 1} of ${pack.steps.length}`, `कदम ${at + 1} / ${pack.steps.length}`)}</p></div><div className="w-10"><StoneStack compact items={pack.steps.map((s, i) => ({ id: s.id, label: pick(s.title), state: i < at ? "verified" : "open" }))} /></div></div>
      <div className="mt-4 min-h-72">
        <p className="text-xl font-semibold leading-snug">{pick(step.prompts)}</p>
        <ul className="mt-4 grid gap-2">{step.fields.map((f) => (
          <li key={f.key} className="rounded-xl border border-line bg-surface px-3 py-2"><span className="block text-sm font-semibold">{pick(f.label)}</span><span className="text-xs text-muted">{kinds[f.type]}{f.unit && ` (${f.unit})`}{!f.required && `, ${t("optional", "वैकल्पिक")}`}</span></li>
        ))}</ul>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-2">
        <button className="icon-btn disabled:opacity-40" disabled={!at} onClick={() => setAt(at - 1)} aria-label={t("Previous step", "पिछला कदम")}><Icon name="back" /></button>
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-amber text-umber"><Icon name="mic" className="size-7" /></span>
        <button className="icon-btn disabled:opacity-40" disabled={at === pack.steps.length - 1} onClick={() => setAt(at + 1)} aria-label={t("Next step", "अगला कदम")}><Icon name="arrow" /></button>
      </div>
    </div>
  );
}
