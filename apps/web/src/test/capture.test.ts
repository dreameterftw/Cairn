// @vitest-environment node
import { expect, test } from "vitest";
import { downsample, encodeWav, joinChunks, loudness } from "../lib/audio";
import { laplacianVariance } from "../lib/blur";
import { clock, showValue } from "../lib/format";
import type { FieldSpec } from "../lib/types";

test("downsampling keeps duration and level", () => {
  const second = new Float32Array(48_000).fill(0.5);
  const out = downsample(second, 48_000, 16_000);
  expect(out).toHaveLength(16_000);
  expect(loudness(out)).toBeCloseTo(0.5);
  expect(downsample(second, 8_000, 16_000)).toBe(second);
});

test("WAV header describes 16-bit mono audio", async () => {
  const buffer = await new Response(encodeWav(new Float32Array([0, 1, -1]), 16_000)).arrayBuffer();
  const view = new DataView(buffer);
  expect(view.getUint32(24, true)).toBe(16_000);
  expect(view.getUint16(34, true)).toBe(16);
  expect(view.getUint32(40, true)).toBe(6);
  expect(view.getInt16(46, true)).toBe(32767);
});

test("chunks are joined in order", () => {
  expect([...joinChunks([new Float32Array([1, 2]), new Float32Array([3])])]).toEqual([1, 2, 3]);
});

test("sharp edges score higher than a flat image", () => {
  const checker = Float32Array.from({ length: 400 }, (_, i) => ((i % 20) + Math.floor(i / 20)) % 2 ? 255 : 0);
  expect(laplacianVariance(checker, 20, 20)).toBeGreaterThan(1000);
  expect(laplacianVariance(new Float32Array(400).fill(90), 20, 20)).toBe(0);
});

test("values read naturally in both languages", () => {
  const metres = { unit: "m", options: [] } as unknown as FieldSpec;
  expect(showValue(0.2, metres, "hi")).toBe("0.2 मीटर");
  expect(showValue(9, { ...metres, unit: "m3" }, "en")).toBe("9 m³");
  expect(showValue(true, undefined, "hi")).toBe("हाँ");
  expect(clock(64.7)).toBe("1:04");
});
