import { usePrefs } from "./prefs";

let context: AudioContext | undefined;

/** A short, quiet tone. Off unless the user turned sounds on. */
function tone(hz: number, ms: number) {
  if (!usePrefs.getState().sounds || !("AudioContext" in window)) return;
  context ??= new AudioContext();
  const osc = context.createOscillator();
  const gain = context.createGain();
  const end = context.currentTime + ms / 1000;
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0.06, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(end);
}

const vibrate = (pattern: number | number[]) => { navigator.vibrate?.(pattern); };

export const feel = {
  settled: () => { vibrate(12); tone(660, 140); },
  attention: () => { vibrate([20, 40, 20]); tone(240, 180); },
};
