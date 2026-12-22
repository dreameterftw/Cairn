import type { Text } from "@codemirror/state";

/** Finds the line for a problem: "line 12", or a path such as "steps.0.fields.2.unit". */
export function lineOf(doc: Text, where: string): number {
  const given = /^line (\d+)$/.exec(where);
  if (given) return Math.min(Number(given[1]), doc.lines);
  let line = 0;
  for (const part of where.split(".")) {
    const index = /^\d+$/.test(part) ? Number(part) : null;
    const wanted = index === null ? new RegExp(`^\\s*(- )?${part.replace(/\W/g, "\\$&")}:`) : /^\s*- /;
    let left = index ?? 0;
    let indent = -1;
    for (let n = line + 1; n <= doc.lines; n++) {
      const text = doc.line(n).text;
      if (!wanted.test(text)) continue;
      const depth = text.search(/\S/);
      if (indent < 0) indent = depth;
      if (index !== null && depth !== indent) continue;
      if (left-- === 0) { line = index === null ? n : n - 1; break; }
    }
  }
  return Math.max(1, Math.min(line, doc.lines));
}
