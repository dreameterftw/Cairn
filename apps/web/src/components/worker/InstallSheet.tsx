import { useEffect, useState } from "react";
import { useText } from "../../lib/prefs";
import { Sheet } from "../Sheet";

interface InstallEvent extends Event { prompt: () => Promise<void> }

/** Offers to install the app, only when the browser says it can and the worker asks. */
export function InstallOffer() {
  const t = useText();
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);
  if (!event) return null;
  return (
    <>
      <button className="btn btn-quiet mt-3 w-full" onClick={() => setOpen(true)}>{t("Add Cairn to this phone", "Cairn को इस फ़ोन में जोड़ें")}</button>
      {open && (
        <Sheet title={t("Add to home screen", "होम स्क्रीन पर जोड़ें")} onClose={() => setOpen(false)}>
          <p>{t("Cairn opens like any other app, and it keeps working when the connection drops.", "Cairn दूसरे ऐप की तरह खुलेगा और कनेक्शन टूटने पर भी चलेगा।")}</p>
          <button className="btn btn-primary mt-5 w-full" onClick={() => { void event.prompt(); setOpen(false); setEvent(null); }}>{t("Add it", "जोड़ें")}</button>
        </Sheet>
      )}
    </>
  );
}
