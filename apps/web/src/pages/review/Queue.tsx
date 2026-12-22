import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { PasscodeForm } from "../../components/ConsoleShell";
import { RecordStatus } from "../../components/RecordStatus";
import { UrgentTag } from "../../components/UrgentTag";
import { Empty, ErrorNote, Loading } from "../../components/states";
import { when } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import { needsPasscode, review, usePasscode, type QueueItem } from "../../lib/review";
import type { SessionStatus } from "../../lib/types";

type Filter = "waiting" | "progress" | "filed" | "all";
const SHOWS: Record<Filter, SessionStatus[]> = {
  waiting: ["SUBMITTED"],
  progress: ["IN_PROGRESS", "RETURNED"],
  filed: ["ACCEPTED_FOR_RECORD"],
  all: ["SUBMITTED", "IN_PROGRESS", "RETURNED", "ACCEPTED_FOR_RECORD"],
};

function Row({ item }: { item: QueueItem }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const where = { SUBMITTED: t("Waiting for you", "आपके पास"), IN_PROGRESS: t("Worker is on it", "वर्कर के पास"), RETURNED: t("Sent back", "वापस भेजा"), ACCEPTED_FOR_RECORD: t("Filed", "फ़ाइल हुआ") }[item.status];
  return (
    <tr className="hover:bg-surface">
      <td><Link className="text-lg font-semibold" to={`/review/${item.id}`}>{pick(item.title)}</Link><span className="block text-sm text-muted">{when(item.submitted_at ?? item.created_at, lang)}{item.synthetic && ` · ${t("synthetic demo", "कृत्रिम डेमो")}`}</span></td>
      <td><div className="flex flex-wrap gap-2">{item.urgent && <UrgentTag />}<RecordStatus status={item.record_status} /></div></td>
      <td className="min-w-64">{item.top_issue ? pick(item.top_issue) : <span className="text-muted">{t("No open items", "कुछ बाकी नहीं")}</span>}{item.blockers > 1 && <span className="block text-sm text-muted">{t(`and ${item.blockers - 1} more`, `और ${item.blockers - 1}`)}</span>}</td>
      <td className="whitespace-nowrap">{where}{item.changed_fields > 0 && <span className="block text-sm text-muted">{t(`${item.changed_fields} changed since return`, `वापसी के बाद ${item.changed_fields} बदले`)}</span>}</td>
    </tr>
  );
}

export default function Queue() {
  const t = useText();
  const code = usePasscode((s) => s.code);
  const [filter, setFilter] = useState<Filter>("waiting");
  const [demo, setDemo] = useState(true);
  const queue = useQuery({ queryKey: ["queue", code], queryFn: review.queue, refetchInterval: 15_000 });
  if (needsPasscode(queue.error)) return <PasscodeForm />;
  const known = (queue.data ?? []).filter((i) => demo || !i.synthetic);
  const shown = known.filter((i) => SHOWS[filter].includes(i.status));
  const names: Record<Filter, string> = { waiting: t("Waiting for you", "आपके पास"), progress: t("With workers", "वर्कर के पास"), filed: t("Filed", "फ़ाइल हुए"), all: t("All", "सभी") };
  return (
    <>
      <h1 className="text-4xl">{t("Records", "रिकॉर्ड")}</h1>
      <p className="mt-1 text-muted">{t("Urgent reports come first, then records with problems.", "ज़रूरी सूचनाएँ सबसे ऊपर हैं, फिर दिक्कत वाले रिकॉर्ड।")}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(Object.keys(names) as Filter[]).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`btn ${filter === f ? "btn-dark" : "btn-quiet"}`}>{names[f]} <span className="font-normal">{known.filter((i) => SHOWS[f].includes(i.status)).length}</span></button>
        ))}
        <label className="ml-auto flex min-h-12 cursor-pointer items-center gap-2"><input type="checkbox" className="size-5 accent-[var(--amber-ink)]" checked={demo} onChange={(e) => setDemo(e.target.checked)} />{t("Show demo records", "डेमो रिकॉर्ड दिखाएँ")}</label>
      </div>
      <div className="mt-5">
        {queue.isPending && <Loading />}
        {queue.isError && <ErrorNote error={queue.error} onRetry={() => void queue.refetch()} />}
        {queue.data && !shown.length && <Empty title={t("Nothing here", "यहाँ कुछ नहीं")}>{t("When a worker sends a record it appears here. You can create one in the worker app or the stress lab.", "वर्कर रिकॉर्ड भेजेगा तो यहाँ दिखेगा। वर्कर ऐप या स्ट्रेस लैब से एक बना सकते हैं।")}</Empty>}
        {shown.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>{t("Record", "रिकॉर्ड")}</th><th>{t("Status", "स्थिति")}</th><th>{t("Look at first", "पहले यह देखें")}</th><th>{t("Where it is", "कहाँ है")}</th></tr></thead>
            <tbody>{shown.map((i) => <Row key={i.id} item={i} />)}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
