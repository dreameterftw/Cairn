import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PasscodeForm } from "../../components/ConsoleShell";
import { Empty, ErrorNote, Loading } from "../../components/states";
import { minutes } from "../../lib/format";
import { usePick, useText } from "../../lib/prefs";
import { needsPasscode, review, usePasscode, type Insights as Data, type PackInsight } from "../../lib/review";

function saveFile(content: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function PackSection({ pack, demo }: { pack: PackInsight; demo: boolean }) {
  const t = useText();
  const pick = usePick();
  const download = useMutation({ mutationFn: () => review.exportCsv(pack.pack_id, demo), onSuccess: (file) => saveFile(file, `cairn-${pack.pack_id}.csv`) });
  const facts = [
    [t("Records", "रिकॉर्ड"), pack.records],
    [t("Sent for review", "समीक्षा के लिए भेजे"), pack.sent],
    [t("Complete now", "अभी पूरे"), pack.complete],
    [t("Sent back at least once", "कम से कम एक बार लौटाए"), pack.sent_back],
    [t("Problems caught on site", "साइट पर पकड़ी दिक्कतें"), pack.caught_on_site],
    [t("Typical time to finish", "पूरा करने का आम समय"), pack.median_minutes === null ? "–" : t(`${minutes(pack.median_minutes)} min`, `${minutes(pack.median_minutes)} मिनट`)],
  ];
  return (
    <section className="border-t border-line pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{pick(pack.title)}</h2>
        <button className="btn btn-quiet" disabled={download.isPending} onClick={() => download.mutate()}>{t("Download spreadsheet (CSV)", "स्प्रेडशीट डाउनलोड करें (CSV)")}</button>
      </div>
      {download.isError && <div className="mt-3"><ErrorNote error={download.error} /></div>}
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
        {facts.map(([name, value]) => <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{name}</dt><dd className="display text-4xl">{value}</dd></div>)}
      </dl>
      {pack.fields.length > 0 && (
        <div className="table-wrap mt-5"><table>
          <thead><tr><th>{t("Item", "चीज़")}</th><th>{t("Missing when sent", "भेजते समय ग़ायब")}</th><th>{t("Asked again", "दोबारा पूछा")}</th><th>{t("Corrected by worker", "वर्कर ने सुधारा")}</th></tr></thead>
          <tbody>{pack.fields.map((f) => <tr key={f.field}><td className="font-semibold">{pick(f.label)}</td><td>{f.missing}</td><td>{f.questioned}</td><td>{f.corrected}</td></tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}

function ExpertQuestions({ data }: { data: Data }) {
  const t = useText();
  const names: Record<string, string> = {
    safety: t("Safety", "सुरक्षा"), engineering: t("Engineering", "इंजीनियरिंग"), medical: t("Medical", "मेडिकल"),
    legal: t("Legal", "क़ानूनी"), financial: t("Payment", "भुगतान"), general: t("Other", "अन्य"),
  };
  const kinds = Object.entries(data.expert_questions);
  if (!kinds.length) return null;
  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-2xl">{t("Expert questions", "विशेषज्ञ के सवाल")}</h2>
      <p className="mt-2 text-lg">{kinds.map(([kind, n]) => `${names[kind] ?? kind}: ${n}`).join(", ")}</p>
      <p className="mt-1 text-muted">
        {t(`${data.urgent} marked urgent.`, `${data.urgent} ज़रूरी।`)}{" "}
        {data.median_answer_minutes !== null && t(`Typical time to an answer: ${minutes(data.median_answer_minutes)} min.`, `जवाब मिलने का आम समय: ${minutes(data.median_answer_minutes)} मिनट।`)}
      </p>
    </section>
  );
}

export default function Insights() {
  const t = useText();
  const code = usePasscode((s) => s.code);
  const [demo, setDemo] = useState(true);
  const query = useQuery({ queryKey: ["insights", code, demo], queryFn: () => review.insights(demo) });
  if (needsPasscode(query.error)) return <PasscodeForm />;
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-5xl">{t("Insights", "क्या सीखा")}</h1>
        <label className="flex min-h-12 cursor-pointer items-center gap-2"><input type="checkbox" className="size-5 accent-[var(--amber-ink)]" checked={demo} onChange={(e) => setDemo(e.target.checked)} />{t("Include demo records", "डेमो रिकॉर्ड शामिल करें")}</label>
      </div>
      <p className="mb-8 mt-1 max-w-prose text-muted">{t("See what keeps going missing, then fix the checklist or the training. Workers are never named or ranked.", "देखें कि बार-बार क्या छूटता है, फिर चेकलिस्ट या ट्रेनिंग सुधारें। किसी वर्कर का नाम या रैंक नहीं दिखता।")}</p>
      {query.isPending && <Loading />}
      {query.isError && <ErrorNote error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.packs.length === 0 && <Empty title={t("No records yet", "अभी कोई रिकॉर्ड नहीं")}>{t("Numbers appear here once workers start jobs.", "वर्कर काम शुरू करेंगे तो यहाँ आँकड़े दिखेंगे।")}</Empty>}
      {query.data && <div className="space-y-10">{query.data.packs.map((p) => <PackSection key={p.pack_id} pack={p} demo={demo} />)}<ExpertQuestions data={query.data} /></div>}
    </div>
  );
}
