import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Dossier } from "../../components/Dossier";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { ErrorNote, Loading } from "../../components/states";
import { api } from "../../lib/api";
import { usePick, useText } from "../../lib/prefs";
import type { Session } from "../../lib/types";
import { useSession } from "../../lib/useSession";

function shareText(session: Session, pick: ReturnType<typeof usePick>, t: ReturnType<typeof useText>) {
  const facts = session.facts.filter((f) => f.display && f.type !== "photo").map((f) => `${pick(f.label)}: ${pick(f.display!)}`);
  const open = session.issues.length ? t(`Open items: ${session.issues.length}`, `बाकी चीज़ें: ${session.issues.length}`) : t("No open items", "कुछ बाकी नहीं");
  return [pick(session.pack.title), ...facts, open].join("\n");
}

export default function DossierPage() {
  const { id = "" } = useParams();
  const t = useText();
  const pick = usePick();
  const queries = useQueryClient();
  const { query, session } = useSession(id);
  const [asking, setAsking] = useState(false);
  const submit = useMutation({
    mutationFn: (acknowledge: boolean) => api.submit(id, acknowledge),
    onSuccess: (next) => { queries.setQueryData(["session", id], next); setAsking(false); },
  });
  if (query.isPending) return <Loading />;
  if (!session) return <main className="p-5"><ErrorNote error={query.error} onRetry={() => void query.refetch()} /></main>;

  const blockers = session.issues.filter((i) => i.severity === "blocker");
  const canSend = session.status === "IN_PROGRESS" || session.status === "RETURNED";
  const share = async () => {
    const text = shareText(session, pick, t);
    if (navigator.share) await navigator.share({ title: pick(session.pack.title), text }).catch(() => undefined);
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  return (
    <main className="flex-1 px-3 pb-10 pt-3 sm:px-5 print:p-0">
      <div className="print:hidden">
        <Link to={`/app/s/${id}`} className="inline-flex min-h-12 items-center gap-1 rounded-xl px-2 no-underline hover:bg-sunk"><Icon name="back" />{t("Back to the job", "काम पर लौटें")}</Link>
        {!canSend && <p role="status" className="mb-3 rounded-2xl bg-amber-wash p-4 text-lg font-semibold">{session.status === "SUBMITTED" ? t("Sent for review.", "समीक्षा के लिए भेज दिया।") : t("Filed for the record.", "रिकॉर्ड में फ़ाइल हो गया।")}</p>}
      </div>
      <Dossier session={session} />
      <div className="mt-5 grid gap-3 print:hidden">
        {submit.isError && !asking && <ErrorNote error={submit.error} />}
        {canSend && <button className="btn btn-primary min-h-16 text-xl" disabled={submit.isPending} onClick={() => (blockers.length ? setAsking(true) : submit.mutate(false))}>{t("Send for review", "समीक्षा के लिए भेजें")}</button>}
        <div className="grid grid-cols-2 gap-3">
          <button className="btn btn-quiet" onClick={() => window.print()}>{t("Print or save PDF", "प्रिंट या PDF")}</button>
          <button className="btn btn-quiet" onClick={() => void share()}>{t("Share summary", "सारांश भेजें")}</button>
        </div>
      </div>
      {asking && (
        <Sheet title={t(`${blockers.length} items are still open`, `${blockers.length} चीज़ें अभी बाकी हैं`)} onClose={() => setAsking(false)}>
          <p>{t("It is quicker to fix these now, while you are on site.", "साइट पर रहते हुए इन्हें अभी ठीक करना आसान है।")}</p>
          <ul className="my-4 list-disc space-y-1 pl-5">{blockers.map((i) => <li key={i.id}>{pick(i.message)}</li>)}</ul>
          {submit.isError && <ErrorNote error={submit.error} />}
          <div className="mt-4 grid gap-3">
            <Link className="btn btn-primary text-lg" to={`/app/s/${id}/issues`}>{t("Fix them now", "अभी ठीक करें")}</Link>
            <button className="btn btn-quiet" disabled={submit.isPending} onClick={() => submit.mutate(true)}>{t("Send with open items", "बाकी चीज़ों के साथ भेजें")}</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
