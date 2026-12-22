import { useEffect, useRef, useState } from "react";
import type WaveSurfer from "wavesurfer.js";
import { clock } from "../lib/format";
import { useText } from "../lib/prefs";
import { Icon } from "./Icon";

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The real recording as a waveform. The part that holds the quoted words is marked. */
export function Waveform({ src, from, to, onTime }: { src: string; from?: number; to?: number; onTime?: (seconds: number) => void }) {
  const t = useText();
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<WaveSurfer>(null);
  const report = useRef(onTime);
  const [length, setLength] = useState(0);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { report.current = onTime; }, [onTime]);
  useEffect(() => {
    let left = false;
    void import("wavesurfer.js").then(({ default: Surfer }) => {
      if (left || !box.current) return;
      const ws = Surfer.create({ container: box.current, url: src, height: 56, barWidth: 2, barGap: 2, barRadius: 2, waveColor: colour("--muted"), progressColor: colour("--amber"), cursorColor: colour("--vermilion") });
      player.current = ws;
      ws.on("ready", (seconds) => { setLength(seconds); if (from) ws.setTime(from); });
      ws.on("timeupdate", (s) => { setNow(s); report.current?.(s); });
      ws.on("play", () => setPlaying(true));
      ws.on("pause", () => setPlaying(false));
      ws.on("error", () => setFailed(true));
    });
    return () => { left = true; player.current?.destroy(); player.current = null; };
  }, [src, from]);
  if (failed) return <audio controls className="mt-3 w-full" src={src}><track kind="captions" /></audio>;
  return (
    <div className="mt-3 flex items-center gap-3">
      <button className="grid size-12 shrink-0 place-items-center rounded-full bg-amber text-umber" onClick={() => void player.current?.playPause()} disabled={!length} aria-label={playing ? t("Pause", "रोकें") : t("Play", "चलाएँ")}><Icon name={playing ? "stop" : "speaker"} /></button>
      <div className="relative min-w-0 flex-1">
        {length > 0 && to !== undefined && <span aria-hidden className="absolute inset-y-0 rounded bg-amber/25" style={{ left: `${((from ?? 0) / length) * 100}%`, width: `${((to - (from ?? 0)) / length) * 100}%` }} />}
        <div ref={box} className="relative min-h-14" />
      </div>
      <span className="font-mono text-xs text-muted">{clock(now)} / {clock(length)}</span>
    </div>
  );
}
