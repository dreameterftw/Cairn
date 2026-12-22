import { useEffect, useId, useState } from "react";
import { looksBlurred } from "../../lib/blur";
import { useText } from "../../lib/prefs";
import { Icon } from "../Icon";
import { CameraViewfinder, canPreview } from "./CameraViewfinder";

interface Props { label: string; primary?: boolean; /** The compact form used in the bottom bar. */ dock?: boolean; disabled?: boolean; onPhoto: (photo: Blob) => void }

function Picker({ camera, className, children, disabled, onFile }: { camera: boolean; className: string; children: React.ReactNode; disabled?: boolean; onFile: (f: File) => void }) {
  const id = useId();
  return (
    <>
      <input
        id={id} type="file" accept="image/*" capture={camera ? "environment" : undefined} disabled={disabled} className="peer sr-only"
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file); }}
      />
      <label htmlFor={id} className={`${className} cursor-pointer peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-disabled:opacity-50`}>{children}</label>
    </>
  );
}

/** Camera and gallery buttons, with an instant blur check before anything is sent. */
export function PhotoButton({ label, primary = false, dock = false, disabled, onPhoto }: Props) {
  const t = useText();
  const [live, setLive] = useState(false);
  const [doubtful, setDoubtful] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => () => { if (doubtful) URL.revokeObjectURL(doubtful.url); }, [doubtful]);

  const check = async (file: File) => {
    if (await looksBlurred(file)) setDoubtful({ file, url: URL.createObjectURL(file) });
    else onPhoto(file);
  };

  if (doubtful) {
    return (
      <div role="alert" className={`panel w-full ${dock ? "absolute inset-x-0 bottom-full" : ""}`}>
        <img src={doubtful.url} alt={t("The photo you just took", "अभी ली गई फ़ोटो")} className="max-h-60 w-full rounded-2xl object-contain" />
        <p className="mt-3 text-lg font-semibold">{t("This looks blurred.", "फ़ोटो धुंधली लग रही है।")}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Picker camera className="btn btn-primary flex-1" onFile={(f) => { setDoubtful(null); void check(f); }}><Icon name="camera" />{t("Take again", "दोबारा लें")}</Picker>
          <button className="btn btn-quiet flex-1" onClick={() => { const { file } = doubtful; setDoubtful(null); onPhoto(file); }}>{t("Send anyway", "फिर भी भेजें")}</button>
        </div>
      </div>
    );
  }
  if (dock) {
    return <Picker camera disabled={disabled} className="grid min-h-14 justify-items-center gap-0.5 justify-self-center rounded-2xl px-2 py-1 text-xs font-semibold hover:bg-sunk" onFile={(f) => void check(f)}><Icon name="camera" className="size-7" />{label}</Picker>;
  }
  return (
    <div className="flex w-full gap-2">
      <Picker camera disabled={disabled} className={`btn flex-1 ${primary ? "btn-primary min-h-16 text-lg" : "btn-quiet"}`} onFile={(f) => void check(f)}><Icon name="camera" />{label}</Picker>
      <Picker camera={false} disabled={disabled} className="btn btn-quiet px-3!" onFile={(f) => void check(f)}><Icon name="image" /><span className="sr-only">{t("Choose from gallery", "गैलरी से चुनें")}</span></Picker>
      {canPreview() && <button className="btn btn-quiet px-3!" disabled={disabled} onClick={() => setLive(true)} aria-label={t("Check focus before taking", "लेने से पहले फ़ोकस जाँचें")}><Icon name="focus" /></button>}
      {live && <CameraViewfinder onClose={() => setLive(false)} onPhoto={(f) => void check(f)} />}
    </div>
  );
}
