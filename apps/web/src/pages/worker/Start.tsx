import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PrefsControls } from "../../components/PrefsControls";
import { Wordmark } from "../../components/Wordmark";
import { ErrorNote, Skeleton } from "../../components/states";
import { InstallOffer } from "../../components/worker/InstallSheet";
import { api } from "../../lib/api";
import { when } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import { useRecents } from "../../lib/recents";
import { useToasts } from "../../lib/toast";
import type { SpeechLang } from "../../lib/types";

export default function Start() {
  const t = useText();
  const pick = usePick();
  const prefs = usePrefs();
  const queries = useQueryClient();
  const navigate = useNavigate();
  const recents = useRecents();
  const show = useToasts((s) => s.show);
  const packs = useQuery({ queryKey: ["packs"], queryFn: api.packs });
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const [packId, setPackId] = useState<string>();
  const [speech, setSpeech] = useState<SpeechLang>(prefs.lang === "hi" ? "hi" : "hinglish");
  const [keepAudio, setKeepAudio] = useState(false);
  const chosen = packId ?? packs.data?.[0]?.id;
  const start = useMutation({
    mutationFn: () => api.start({ pack_id: chosen!, lang: speech, keep_audio: keepAudio }),
    onSuccess: (session) => {
      queries.setQueryData(["session", session.id], session);
      recents.add({ id: session.id, title: session.pack.title, at: session.created_at });
      navigate(`/app/s/${session.id}`);
    },
  });
  const chooseSpeech = (lang: SpeechLang) => {
    setSpeech(lang);
    if (lang !== "hinglish") prefs.set({ lang });
  };

  return (
    <main className="flex-1 px-5 pb-10 pt-4">
      <header className="flex items-center justify-between"><Wordmark /><PrefsControls /></header>
      <div className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-12">
      <div>
      <h1 className="mt-6 text-3xl lg:text-4xl">{t("What are you recording?", "क्या दर्ज करना है?")}</h1>
      {packs.isPending && <div className="mt-5"><Skeleton rows={2} className="h-28" /></div>}
      {packs.isError && <div className="mt-5"><ErrorNote error={packs.error} onRetry={() => void packs.refetch()} /></div>}
      <fieldset className="mt-5 space-y-3">
        <legend className="sr-only">{t("Task", "काम")}</legend>
        {packs.data?.map((p) => (
          <label key={p.id} className="flex cursor-pointer gap-4 rounded-2xl border border-line bg-surface p-4 has-checked:border-amber-ink has-checked:bg-amber-wash has-focus-visible:outline-3">
            <input type="radio" name="pack" className="mt-1.5 size-5 accent-[var(--amber-ink)]" checked={chosen === p.id} onChange={() => setPackId(p.id)} />
            <span>
              <span className="block text-xl font-semibold">{pick(p.title)}</span>
              <span className="block text-muted">{pick(p.description)}</span>
              {p.synthetic_notice && <span className="mt-1 block text-sm text-muted">{t("Practice example with made-up limits.", "अभ्यास का उदाहरण, सीमाएँ काल्पनिक हैं।")}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <Link to="/#how-to-use" className="mt-4 inline-flex min-h-12 items-center font-semibold underline underline-offset-4">{t("New here? See how to use it", "पहली बार? इस्तेमाल का तरीका देखें")}</Link>
      </div>

      <div className="lg:mt-6 lg:rounded-3xl lg:border lg:border-line lg:bg-surface lg:p-6">
      <fieldset className="mt-4 lg:mt-0">
        <legend className="text-xl font-semibold">{t("I will speak", "मैं बोलूँगा/बोलूँगी")}</legend>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(["hinglish", "hi", "en"] as const).map((lang) => (
            <label key={lang} className="btn cursor-pointer border border-line bg-surface px-3! has-checked:border-amber-ink has-checked:bg-amber-wash has-focus-visible:outline-3">
              <input type="radio" name="speech" className="sr-only" checked={speech === lang} onChange={() => chooseSpeech(lang)} />
              {{ hinglish: t("Mixed", "मिला-जुला"), hi: "हिंदी", en: "English" }[lang]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-6 accent-[var(--amber-ink)]" checked={keepAudio} onChange={(e) => setKeepAudio(e.target.checked)} />
        <span>{t("Keep my recordings for the reviewer", "मेरी रिकॉर्डिंग रिव्यूअर के लिए रखें")}<span className="block text-muted">{t("If off, each recording is deleted once it is written down.", "बंद होने पर हर रिकॉर्डिंग लिखने के बाद मिटा दी जाती है।")}</span></span>
      </label>
      {health.data && !health.data.asr_ready && (
        <p className="mt-6 rounded-2xl bg-amber-wash p-4">{t("Speech recognition is not set up on this server. You can type instead.", "इस सर्वर पर आवाज़ पहचान चालू नहीं है। आप टाइप कर सकते हैं।")}</p>
      )}
      {start.isError && <div className="mt-6"><ErrorNote error={start.error} /></div>}
      <button className="btn btn-primary mt-6 min-h-16 w-full text-xl" disabled={!chosen || start.isPending} onClick={() => start.mutate()}>{start.isPending ? t("Starting…", "शुरू हो रहा है…") : t("Start", "शुरू करें")}</button>
      <InstallOffer />
      </div>
      </div>

      {recents.items.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl">{t("Continue an earlier job", "पुराना काम जारी रखें")}</h2>
          <ul className="mt-2 divide-y divide-line">
            {recents.items.map((r) => (
              <li key={r.id} className="flex items-center gap-2">
                <Link className="min-w-0 flex-1 py-4 no-underline hover:underline" to={`/app/s/${r.id}`}><span className="block font-semibold">{pick(r.title)}</span><span className="text-muted">{when(r.at, prefs.lang)}</span></Link>
                <button className="btn" onClick={() => { recents.remove(r.id); show(t("Hidden from this list", "सूची से छिपाया"), () => recents.add(r)); }}>{t("Hide", "छिपाएँ")}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
