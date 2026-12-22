import { useText } from "../../lib/prefs";
import { TRACE, type useRecorder } from "../../lib/useRecorder";
import { Icon } from "../Icon";

/** One big tap to start and one to stop. The bars are the real sound level. */
export function MicButton({ recorder, disabled, small = false }: { recorder: ReturnType<typeof useRecorder>; disabled?: boolean; small?: boolean }) {
  const t = useText();
  const { recording, trace, noisy, problem, start, stop } = recorder;
  const loud = recording && noisy;
  const message = problem === "denied"
    ? t("The microphone is blocked. Allow it in the browser, or type.", "माइक बंद है। ब्राउज़र में अनुमति दें या टाइप करें।")
    : problem === "unsupported"
      ? t("This browser cannot record. Please type.", "यह ब्राउज़र रिकॉर्ड नहीं कर सकता। टाइप करें।")
      : loud
        ? t("Too noisy. Move the phone closer.", "शोर बहुत है। फ़ोन पास लाएँ।")
        : recording ? t("Listening. Tap to stop.", "सुन रहा हूँ। रोकने के लिए दबाएँ।") : t("Tap and speak", "दबाकर बोलें");
  const level = trace.at(-1) ?? 0;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        key={String(loud)}
        className={`relative grid ${small ? "size-14" : "size-20"} place-items-center rounded-full shadow-soft transition-colors ${recording ? "bg-ink text-ground" : "bg-amber text-umber"} ${loud ? "shake" : ""} disabled:opacity-50`}
        onClick={() => (recording ? stop() : void start())}
        disabled={disabled}
        aria-label={recording ? t("Stop and send", "रोकें और भेजें") : t("Speak", "बोलें")}
        aria-pressed={recording}
      >
        {recording && <span aria-hidden className={`absolute inset-0 rounded-full border-4 ${loud ? "border-vermilion" : "border-ok"}`} style={{ transform: `scale(${1.1 + level * 0.35})` }} />}
        <Icon name={recording ? "stop" : "mic"} className={small ? "size-7" : "size-9"} />
      </button>
      {recording && (
        <div aria-hidden className="flex h-6 items-center gap-0.5">
          {Array.from({ length: TRACE }, (_, i) => <span key={i} className={`w-1 rounded-full ${loud ? "bg-vermilion" : "bg-ok"}`} style={{ height: `${12 + (trace[i - TRACE + trace.length] ?? 0) * 88}%` }} />)}
        </div>
      )}
      <p role="status" className={`text-center text-sm font-semibold ${loud || problem ? "text-alert" : ""}`}>{message}</p>
      {recording && <meter className="sr-only" min={0} max={1} value={level}>{t("Voice level", "आवाज़ का स्तर")}</meter>}
    </div>
  );
}
