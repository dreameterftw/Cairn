import { clock } from "../lib/format";
import { useText } from "../lib/prefs";
import type { Evidence } from "../lib/types";
import { Icon, type IconName } from "./Icon";

const ICON: Record<Evidence["type"], IconName> = { audio: "mic", text: "keyboard", form: "inbox", photo: "image", ocr: "focus" };

/** Where a value came from, in one line: the exact words, a photo or a paper form. */
export function EvidenceChip({ evidence }: { evidence: Evidence }) {
  const t = useText();
  const source = { audio: t("Said", "बोला"), text: t("Typed", "टाइप किया"), form: t("On the form", "फ़ॉर्म पर"), ocr: t("Read from photo", "फ़ोटो से पढ़ा"), photo: t("Photo", "फ़ोटो") }[evidence.type];
  return (
    <span className="inline-flex max-w-full items-start gap-1.5 rounded-lg bg-sunk px-2 py-0.5 text-left text-sm">
      <Icon name={ICON[evidence.type]} className="mt-0.5 size-4" />
      <span className="min-w-0 break-words">{source}{evidence.type !== "photo" && <>: “{evidence.quote}”</>}{evidence.t_start !== null && <span className="font-mono text-xs"> {clock(evidence.t_start)}</span>}</span>
    </span>
  );
}
