import { useEffect, useRef, useState } from "react";
import { isBlurred, sharpness } from "../../lib/blur";
import { useText } from "../../lib/prefs";
import { Icon } from "../Icon";
import { Sheet } from "../Sheet";

export const canPreview = () => !!navigator.mediaDevices?.getUserMedia;

/** Live camera with a focus check a few times a second. Files from here carry no date or place. */
export function CameraViewfinder({ onClose, onPhoto }: { onClose: () => void; onPhoto: (photo: File) => void }) {
  const t = useText();
  const video = useRef<HTMLVideoElement>(null);
  const [score, setScore] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let stream: MediaStream | undefined;
    let left = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } } }).then((s) => {
      if (left) return s.getTracks().forEach((track) => track.stop());
      stream = s;
      if (video.current) video.current.srcObject = s;
    }, () => setBlocked(true));
    const timer = setInterval(() => {
      const v = video.current;
      if (v?.videoWidth) setScore(sharpness(v, v.videoWidth, v.videoHeight, 320));
    }, 350);
    return () => { left = true; clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, []);
  const take = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((blob) => { if (blob) { onPhoto(new File([blob], "photo.jpg", { type: "image/jpeg" })); onClose(); } }, "image/jpeg", 0.92);
  };
  const soft = isBlurred(score);
  return (
    <Sheet title={t("Focus check", "फ़ोकस की जाँच")} onClose={onClose}>
      {blocked ? <p role="alert">{t("The camera is blocked. Use the normal photo button.", "कैमरा बंद है। सामान्य फ़ोटो बटन का उपयोग करें।")}</p> : (
        <>
          <div className="relative overflow-hidden rounded-2xl bg-black">
            <video ref={video} autoPlay playsInline muted className="aspect-3/4 w-full object-cover" />
            <span aria-hidden className={`absolute inset-5 rounded-xl border-2 ${soft ? "border-dashed border-vermilion" : "border-ok"}`} />
          </div>
          <p role="status" className="mt-3 flex items-center gap-2 font-semibold"><Icon name={soft ? "alert" : "focus"} />{score === null ? t("Starting the camera", "कैमरा चालू हो रहा है") : soft ? t("Blurred. Hold still or move back.", "धुंधला है। फ़ोन स्थिर रखें या पीछे हटें।") : t("Sharp enough", "साफ़ दिख रहा है")}</p>
          <button className="btn btn-primary mt-3 min-h-14 w-full text-lg" disabled={score === null} onClick={take}><Icon name="camera" />{t("Take photo", "फ़ोटो लें")}</button>
          <p className="mt-3 text-sm text-muted">{t("Photos taken here have no date or place inside the file. The normal camera keeps them.", "यहाँ ली गई फ़ोटो में तारीख़ और जगह नहीं होती। सामान्य कैमरा उन्हें रखता है।")}</p>
        </>
      )}
    </Sheet>
  );
}
