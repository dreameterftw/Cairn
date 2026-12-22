import * as m from "motion/react-m";
import type { ReactNode } from "react";
import type { Action } from "../../lib/api";
import { usePick } from "../../lib/prefs";
import type { Prompt, Session } from "../../lib/types";
import { PromptActions } from "./PromptActions";

/** Slides up whenever a number needs a yes. The page behind it stays usable. */
export function ReadBack({ session, prompt, busy, act, children }: { session: Session; prompt: Prompt; busy: boolean; act: (a: Action) => void; children: ReactNode }) {
  const pick = usePick();
  const facts = prompt.fields.map((f) => session.facts.find((x) => x.field === f)!).filter((f) => f.display);
  return (
    <m.footer key={prompt.fields.join()} initial={{ y: 140 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 340, damping: 32 }} className="glass sticky bottom-0 z-20 rounded-t-3xl px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 shadow-soft lg:rounded-3xl lg:p-6">
      <h1 className="text-xl leading-snug">{pick(prompt.text)}</h1>
      {prompt.kind === "confirm" && (
        <dl className="my-3 grid auto-cols-fr grid-flow-col gap-2">
          {facts.map((f) => <div key={f.field} className="rounded-xl bg-amber-wash px-2 py-2 text-center"><dt className="truncate text-xs">{pick(f.label)}</dt><dd className="text-xl font-bold tabular-nums">{pick(f.display!)}</dd></div>)}
        </dl>
      )}
      <div className={prompt.kind === "choose" ? "mt-3" : ""}><PromptActions session={session} prompt={prompt} busy={busy} act={act} /></div>
      {children}
    </m.footer>
  );
}
