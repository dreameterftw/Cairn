import { Text } from "@codemirror/state";
import { expect, test } from "vitest";
import { lineOf } from "../lib/yamlLine";

const pack = Text.of(["id: x", "title: { en: A, hi: B }", "steps:", "  - id: one", "    fields:", "      - key: a", "        unit: m", "      - key: b", "        unit: furlong", "  - id: two"]);

test("pack problems point at the right line", () => {
  expect(lineOf(pack, "line 4")).toBe(4);
  expect(lineOf(pack, "title")).toBe(2);
  expect(lineOf(pack, "steps.0.fields.1.unit")).toBe(9);
  expect(lineOf(pack, "steps.1.id")).toBe(10);
  expect(lineOf(pack, "nowhere")).toBe(1);
});
