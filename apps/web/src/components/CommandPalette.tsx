import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { when } from "../lib/format";
import { usePick, usePrefs, useText } from "../lib/prefs";
import { review } from "../lib/review";
import { Icon, type IconName } from "./Icon";

interface Entry { to: string; icon: IconName; name: string; detail?: string }
const SHOWN = 9;

function useEntries(): Entry[] {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const queue = useQuery({ queryKey: ["queue-palette"], queryFn: review.queue, retry: false });
  const packs = useQuery({ queryKey: ["packs"], queryFn: api.packs });
  return [
    { to: "/review", icon: "inbox", name: t("Records", "रिकॉर्ड") },
    { to: "/review/escalations", icon: "question", name: t("Expert questions", "विशेषज्ञ के सवाल") },
    { to: "/review/insights", icon: "chart", name: t("Insights", "क्या सीखा") },
    { to: "/studio", icon: "code", name: t("Pack Studio", "पैक स्टूडियो") },
    { to: "/app", icon: "mic", name: t("Worker app", "वर्कर ऐप") },
    { to: "/demo", icon: "stack", name: t("Stress lab", "स्ट्रेस लैब") },
    ...(queue.data ?? []).flatMap((i): Entry[] => {
      const detail = `${when(i.created_at, lang)} · ${i.id.slice(-6)}`;
      return [{ to: `/review/${i.id}`, icon: "inbox", name: pick(i.title), detail }, { to: `/audit/${i.id}`, icon: "link", name: t(`Audit: ${i.title.en}`, `ऑडिट: ${i.title.hi}`), detail }];
    }),
    ...(packs.data ?? []).map((p): Entry => ({ to: `/studio?pack=${p.id}`, icon: "code", name: t(`Pack: ${p.title.en}`, `पैक: ${p.title.hi}`) })),
  ];
}

/** Ctrl K: jump to a record, its audit trail or a pack. */
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const t = useText();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState("");
  const [at, setAt] = useState(0);
  const wanted = words.toLowerCase().split(/\s+/);
  const found = useEntries().filter((e) => wanted.every((w) => `${e.name} ${e.detail ?? ""}`.toLowerCase().includes(w))).slice(0, SHOWN);
  useEffect(() => { ref.current?.showModal(); }, []);
  const go = (entry: Entry | undefined) => { if (entry) { onClose(); void navigate(entry.to); } };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); setAt((n) => (n + step + found.length) % Math.max(found.length, 1)); }
    if (e.key === "Enter") { e.preventDefault(); go(found[at]); }
  };
  return (
    <dialog ref={ref} aria-label={t("Jump to", "यहाँ जाएँ")} onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()} className="glass mx-auto mt-[12vh] w-[min(36rem,calc(100%-2rem))] rounded-2xl p-0 text-ink shadow-soft backdrop:bg-black/50">
      <input autoFocus role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={found[at] && `palette-${at}`} aria-label={t("Search records, packs and pages", "रिकॉर्ड, पैक और पेज खोजें")} placeholder={t("Search records, packs and pages", "रिकॉर्ड, पैक और पेज खोजें")} className="w-full border-b border-line bg-transparent px-5 py-4 text-lg outline-none" value={words} onChange={(e) => { setWords(e.target.value); setAt(0); }} onKeyDown={keys} />
      <ul id="palette-list" role="listbox" className="max-h-96 overflow-y-auto p-2">
        {found.map((e, i) => (
          <li key={e.to} id={`palette-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => go(e)} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 ${i === at ? "bg-sunk" : ""}`}><Icon name={e.icon} className="size-5 text-muted" />{e.name}<span className="ml-auto font-mono text-xs text-muted">{e.detail}</span></li>
        ))}
        {!found.length && <li className="px-3 py-4 text-muted">{t("Nothing matches", "कुछ नहीं मिला")}</li>}
      </ul>
    </dialog>
  );
}
