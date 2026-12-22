import { useText } from "../../lib/prefs";
import type { useRecorder } from "../../lib/useRecorder";
import { Icon } from "../Icon";

/** One big tap to start and one to stop. The ring grows with the voice. */
export function MicButton({ recorder, disabled }: { recorder: ReturnType<typeof useRecorder>; disabled?: boolean }) {
  const t = useText();
  const { recording, level, noisy, problem, start, stop } = recorder;
  const message = problem === "denied"
    ? t("The microphone is blocked. Allow it in the browser, or type.", "माइक बंद है। ब्राउज़र में अनुमति दें या टाइप करें।")
    : problem === "unsupported"
      ? t("This browser cannot record. Please type.", "यह ब्राउज़र रिकॉर्ड नहीं कर सकता। टाइप करें।")
      : recording && noisy
        ? t("Too noisy. Move the phone closer.", "शोर बहुत है। फ़ोन पास लाएँ।")
        : recording ? t("Listening. Tap to stop.", "सुन रहा हूँ। रोकने के लिए दबाएँ।") : t("Tap and speak", "दबाकर बोलें");
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        className={`relative grid size-22 place-items-center rounded-full ${recording ? "bg-alert text-ground" : "bg-amber text-[#2a2724]"} disabled:opacity-50`}
        onClick={() => (recording ? stop() : void start())}
        disabled={disabled}
        aria-label={recording ? t("Stop and send", "रोकें और भेजें") : t("Speak", "बोलें")}
        aria-pressed={recording}
      >
        {recording && <span aria-hidden className="absolute inset-0 rounded-full border-4 border-alert" style={{ transform: `scale(${1.08 + level * 0.45})`, opacity: 0.35 + level * 0.5 }} />}
        <Icon name={recording ? "stop" : "mic"} className="size-10" />
      </button>
      <p role="status" className={`text-center font-semibold ${noisy || problem ? "text-alert" : ""}`}>{message}</p>
      {recording && <meter className="sr-only" min={0} max={1} value={level}>{t("Voice level", "आवाज़ का स्तर")}</meter>}
    </div>
  );
}
