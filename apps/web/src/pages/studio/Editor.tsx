import { yaml } from "@codemirror/lang-yaml";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";
import type { Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import type { PackProblem } from "../../lib/studio";
import { lineOf } from "../../lib/yamlLine";

const theme = EditorView.theme({
  "&": { height: "70dvh", fontSize: "0.85rem", backgroundColor: "var(--surface)", color: "var(--ink)" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6" },
  ".cm-gutters": { backgroundColor: "var(--sunk)", color: "var(--muted)", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--amber) 12%, transparent)" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "color-mix(in srgb, var(--amber) 35%, transparent) !important" },
  ".cm-tooltip": { backgroundColor: "var(--surface)", color: "var(--ink)", border: "1px solid var(--line)" },
});

function toDiagnostics(doc: Text, problems: PackProblem[]): Diagnostic[] {
  return problems.map((p) => {
    const line = doc.line(lineOf(doc, p.where));
    return { from: line.from, to: line.to, severity: p.level, message: p.message };
  });
}

export default function Editor({ label, source, problems, onEdit }: { label: string; source: string; problems: PackProblem[]; onEdit: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const edit = useRef(onEdit);
  useEffect(() => { edit.current = onEdit; }, [onEdit]);
  useEffect(() => {
    const made = new EditorView({
      parent: box.current!,
      extensions: [basicSetup, yaml(), lintGutter(), theme, EditorView.contentAttributes.of({ "aria-label": label }), EditorView.updateListener.of((u) => { if (u.docChanged) edit.current(u.state.doc.toString()); })],
    });
    view.current = made;
    return () => made.destroy();
  }, [label]);
  useEffect(() => {
    const now = view.current;
    if (now && now.state.doc.toString() !== source) now.dispatch({ changes: { from: 0, to: now.state.doc.length, insert: source } });
  }, [source, label]);
  useEffect(() => {
    const now = view.current;
    if (now) now.dispatch(setDiagnostics(now.state, toDiagnostics(now.state.doc, problems)));
  }, [problems, source, label]);
  return <div ref={box} className="mt-2 overflow-hidden rounded-2xl border border-muted" />;
}
