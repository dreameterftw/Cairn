import { useCallback, useEffect, useRef, useState } from "react";
import { downsample, encodeWav, joinChunks, loudness, TARGET_RATE } from "./audio";

const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  process(inputs) { if (inputs[0][0]) this.port.postMessage(inputs[0][0].slice()); return true; }
});`;
const MAX_SECONDS = 60;
/** In hands-free mode, give up after this long without any speech. A tap starts it again. */
const WAIT_FOR_SPEECH_SECONDS = 12;
/** How many recent levels the waveform shows. */
export const TRACE = 32;
const NOISY_FLOOR = 0.05;
const SPEECH_OVER_FLOOR = 3;

interface Live {
  context: AudioContext;
  stream: MediaStream;
  chunks: Float32Array[];
  levels: number[];
  heardSpeech: boolean;
  lastSpeechAt: number;
}
interface Options {
  onDone: (audio: Blob) => void;
  /** Stop by itself after this many quiet milliseconds once speech was heard. */
  stopAfterSilence?: number;
}

/** Background level: the quiet tenth of the last few seconds. */
function noiseFloor(levels: number[]): number {
  const recent = levels.slice(-400).sort((a, b) => a - b);
  return recent[Math.floor(recent.length / 10)] ?? 0;
}

export function useRecorder({ onDone, stopAfterSilence }: Options) {
  const live = useRef<Live | null>(null);
  const [recording, setRecording] = useState(false);
  const [trace, setTrace] = useState<number[]>([]);
  const [noisy, setNoisy] = useState(false);
  const [problem, setProblem] = useState<"denied" | "unsupported" | null>(null);

  const release = useCallback(() => {
    const current = live.current;
    live.current = null;
    current?.stream.getTracks().forEach((track) => track.stop());
    void current?.context.close();
    setRecording(false);
    setTrace([]);
    return current;
  }, []);

  const stop = useCallback(() => {
    const rate = live.current?.context.sampleRate ?? TARGET_RATE;
    const finished = release();
    if (!finished) return;
    const samples = downsample(joinChunks(finished.chunks), rate);
    onDone(encodeWav(samples, Math.min(rate, TARGET_RATE)));
  }, [onDone, release]);

  const hear = useCallback((chunk: Float32Array) => {
    const current = live.current;
    if (!current) return;
    current.chunks.push(chunk);
    const now = loudness(chunk);
    current.levels.push(now);
    const seconds = (current.chunks.length * chunk.length) / current.context.sampleRate;
    const floor = noiseFloor(current.levels);
    if (now > Math.max(0.01, floor * SPEECH_OVER_FLOOR)) {
      current.heardSpeech = true;
      current.lastSpeechAt = seconds;
    }
    if (current.levels.length % 12 === 0) {
      setTrace((all) => [...all.slice(1 - TRACE), Math.min(1, now * 6)]);
      setNoisy(floor > NOISY_FLOOR);
    }
    const quietFor = (seconds - current.lastSpeechAt) * 1000;
    if (stopAfterSilence && !current.heardSpeech && seconds > WAIT_FOR_SPEECH_SECONDS) return void release();
    if (seconds > MAX_SECONDS || (stopAfterSilence && current.heardSpeech && quietFor > stopAfterSilence)) stop();
  }, [release, stop, stopAfterSilence]);

  const start = useCallback(async () => {
    if (live.current) return;
    setProblem(null);
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) return setProblem("unsupported");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true } });
      const context = new AudioContext();
      const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
      await context.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const tap = new AudioWorkletNode(context, "tap");
      live.current = { context, stream, chunks: [], levels: [], heardSpeech: false, lastSpeechAt: 0 };
      tap.port.onmessage = (e: MessageEvent<Float32Array>) => hear(e.data);
      context.createMediaStreamSource(stream).connect(tap);
      setRecording(true);
    } catch {
      release();
      setProblem("denied");
    }
  }, [hear, release]);

  useEffect(() => () => void release(), [release]);
  return { recording, trace, noisy, problem, start, stop };
}
