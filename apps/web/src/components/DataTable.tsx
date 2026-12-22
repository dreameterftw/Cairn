import { useEffect, useRef, useState, type ReactNode } from "react";

export interface Column<Row> { key: string; title: string; cell: (row: Row) => ReactNode; sort?: (row: Row) => number | string; className?: string }
interface Props<Row> { caption: string; columns: Column<Row>[]; rows: Row[]; id: (row: Row) => string; onOpen: (row: Row) => void }

const isTyping = (e: KeyboardEvent) => !!(e.target as HTMLElement).closest("input, textarea, select, dialog, .cm-editor");

/** Sortable table. J and K move, Enter opens. Without a chosen sort it keeps the given order. */
export function DataTable<Row>({ caption, columns, rows, id, onOpen }: Props<Row>) {
  const [sort, setSort] = useState<{ key: string; down: boolean } | null>(null);
  const [at, setAt] = useState(-1);
  const body = useRef<HTMLTableSectionElement>(null);
  const by = columns.find((c) => c.key === sort?.key)?.sort;
  const shown = by ? [...rows].sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0) * (sort!.down ? -1 : 1)) : rows;
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "j" || e.key === "k") {
        const next = Math.max(0, Math.min(shown.length - 1, at + (e.key === "j" ? 1 : -1)));
        setAt(next);
        body.current?.rows[next]?.scrollIntoView({ block: "nearest" });
      }
      if (e.key === "Enter" && shown[at] && !(e.target as HTMLElement).closest("a, button")) onOpen(shown[at]);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const toggle = (key: string) => setSort((s) => (s?.key !== key ? { key, down: false } : s.down ? null : { key, down: true }));
  return (
    <div className="table-wrap rounded-2xl border border-line bg-surface">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-surface">
          <tr>{columns.map((c) => (
            <th key={c.key} aria-sort={sort?.key === c.key ? (sort.down ? "descending" : "ascending") : undefined}>
              {c.sort ? <button className="font-semibold hover:text-ink" onClick={() => toggle(c.key)}>{c.title}<span aria-hidden className="font-mono"> {sort?.key === c.key ? (sort.down ? "↓" : "↑") : "↕"}</span></button> : c.title}
            </th>
          ))}</tr>
        </thead>
        <tbody ref={body}>{shown.map((row, i) => (
          <tr key={id(row)} aria-current={i === at || undefined} className={i === at ? "bg-sunk" : "hover:bg-ground"}>{columns.map((c) => <td key={c.key} className={c.className}>{c.cell(row)}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}
