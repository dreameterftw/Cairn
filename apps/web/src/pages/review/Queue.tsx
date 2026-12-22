import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams, useViewTransitionState } from "react-router-dom";
import { BentoCard } from "../../components/BentoCard";
import { PasscodeForm } from "../../components/ConsoleShell";
import { DataTable, type Column } from "../../components/DataTable";
import { RecordStatus } from "../../components/RecordStatus";
import { Empty, ErrorNote, Skeleton } from "../../components/states";
import { TrustStrip } from "../../components/TrustStrip";
import { UrgentTag } from "../../components/UrgentTag";
import { minutes, when } from "../../lib/format";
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
const SAVED = "cairn-queue-filter";

function RecordLink({ item }: { item: QueueItem }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const to = `/review/${item.id}`;
  const moving = useViewTransitionState(to);
  return (
    <>
      <Link viewTransition className="font-semibold" style={{ viewTransitionName: moving ? "record-title" : undefined }} to={to}>{pick(item.title)}</Link>
      <span className="block text-sm text-muted">{when(item.submitted_at ?? item.created_at, lang)}{item.synthetic && ` · ${t("synthetic demo", "कृत्रिम डेमो")}`}</span>
    </>
  );
}

function useColumns(): Column<QueueItem>[] {
  const t = useText();
  const pick = usePick();
  const where = { SUBMITTED: t("Waiting for you", "आपके पास"), IN_PROGRESS: t("Worker is on it", "वर्कर के पास"), RETURNED: t("Sent back", "वापस भेजा"), ACCEPTED_FOR_RECORD: t("Filed", "फ़ाइल हुआ") };
  return [
    { key: "record", title: t("Record", "रिकॉर्ड"), sort: (i) => i.submitted_at ?? i.created_at, className: "min-w-52", cell: (i) => <RecordLink item={i} /> },
    { key: "status", title: t("Status", "स्थिति"), sort: (i) => i.record_status, cell: (i) => <div className="flex flex-wrap gap-2">{i.urgent && <UrgentTag />}<RecordStatus status={i.record_status} /></div> },
    { key: "facts", title: t("Facts", "तथ्य"), sort: (i) => i.trust.unresolved ?? 0, cell: (i) => <TrustStrip trust={i.trust} /> },
    { key: "first", title: t("Look at first", "पहले यह देखें"), className: "min-w-60", cell: (i) => <>{i.top_issue ? pick(i.top_issue) : <span className="text-muted">{t("No open items", "कुछ बाकी नहीं")}</span>}{i.blockers > 1 && <span className="block text-sm text-muted">{t(`and ${i.blockers - 1} more`, `और ${i.blockers - 1}`)}</span>}</> },
    { key: "where", title: t("Where it is", "कहाँ है"), sort: (i) => i.status, className: "whitespace-nowrap", cell: (i) => <>{where[i.status]}{i.changed_fields > 0 && <span className="block text-sm text-muted">{t(`${i.changed_fields} changed since return`, `वापसी के बाद ${i.changed_fields} बदले`)}</span>}</> },
  ];
}

function Summary({ items, demo }: { items: QueueItem[]; demo: boolean }) {
  const t = useText();
  const code = usePasscode((s) => s.code);
  const insights = useQuery({ queryKey: ["insights", code, demo], queryFn: () => review.insights(demo) });
  const waiting = items.filter((i) => i.status === "SUBMITTED");
  const total = (key: "blockers" | "warnings" | "open_tickets") => waiting.reduce((n, i) => n + i[key], 0);
  const urgent = waiting.filter((i) => i.urgent).length;
  const typical = minutes(insights.data?.median_review_minutes ?? null);
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <BentoCard label={t("Waiting for review", "समीक्षा बाकी")} value={waiting.length} />
      <BentoCard label={t("Open items in those", "उनमें बाकी चीज़ें")} value={total("blockers") + total("warnings")} note={t(`${total("blockers")} must fix, ${total("warnings")} worth a look`, `${total("blockers")} ज़रूरी, ${total("warnings")} देखने लायक`)} />
      <BentoCard label={t("Expert questions open", "विशेषज्ञ के खुले सवाल")} value={total("open_tickets")} tone={urgent ? "alert" : "plain"} note={urgent ? t(`${urgent} urgent`, `${urgent} ज़रूरी`) : undefined} />
      <BentoCard label={t("Typical time to review", "समीक्षा का आम समय")} value={typical} unit={t("min", "मिनट")} note={typical === null ? t("No decisions yet", "अभी कोई फ़ैसला नहीं") : t("Median, from sent to decided", "माध्यिका, भेजने से फ़ैसले तक")} />
    </div>
  );
}

export default function Queue() {
  const t = useText();
  const navigate = useNavigate();
  const code = usePasscode((s) => s.code);
  const [params, setParams] = useSearchParams(localStorage.getItem(SAVED) ?? "");
  const columns = useColumns();
  const filter = (Object.keys(SHOWS) as Filter[]).find((f) => f === params.get("show")) ?? "waiting";
  const demo = params.get("demo") !== "no";
  const choose = (show: Filter, withDemo: boolean) => {
    const next = new URLSearchParams({ show, demo: withDemo ? "yes" : "no" });
    localStorage.setItem(SAVED, next.toString());
    setParams(next, { replace: true });
  };
  const queue = useQuery({ queryKey: ["queue", code], queryFn: review.queue, refetchInterval: 15_000 });
  if (needsPasscode(queue.error)) return <PasscodeForm />;
  const known = (queue.data ?? []).filter((i) => demo || !i.synthetic);
  const shown = known.filter((i) => SHOWS[filter].includes(i.status));
  const names: Record<Filter, string> = { waiting: t("Waiting for you", "आपके पास"), progress: t("With workers", "वर्कर के पास"), filed: t("Filed", "फ़ाइल हुए"), all: t("All", "सभी") };
  return (
    <>
      <h1 className="display text-5xl">{t("Records", "रिकॉर्ड")}</h1>
      <Summary items={known} demo={demo} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(Object.keys(names) as Filter[]).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => choose(f, demo)} className={`btn text-sm ${filter === f ? "btn-dark" : "btn-quiet"}`}>{names[f]} <span className="font-mono font-normal">{known.filter((i) => SHOWS[f].includes(i.status)).length}</span></button>
        ))}
        <label className="ml-auto flex min-h-12 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[var(--amber-ink)]" checked={demo} onChange={(e) => choose(filter, e.target.checked)} />{t("Show demo records", "डेमो रिकॉर्ड दिखाएँ")}</label>
      </div>
      <div className="mt-4">
        {queue.isPending && <Skeleton rows={5} className="h-16" />}
        {queue.isError && <ErrorNote error={queue.error} onRetry={() => void queue.refetch()} />}
        {queue.data && !shown.length && <Empty title={t("Nothing here", "यहाँ कुछ नहीं")}>{t("When a worker sends a record it appears here. You can create one in the worker app or the stress lab.", "वर्कर रिकॉर्ड भेजेगा तो यहाँ दिखेगा। वर्कर ऐप या स्ट्रेस लैब से एक बना सकते हैं।")}</Empty>}
        {shown.length > 0 && <DataTable caption={t("Records", "रिकॉर्ड")} columns={columns} rows={shown} id={(i) => i.id} onOpen={(i) => void navigate(`/review/${i.id}`, { viewTransition: true })} />}
        <p className="mt-3 text-sm text-muted">{t("Urgent reports come first, then records with problems. J and K move, Enter opens, Ctrl K jumps.", "ज़रूरी सूचनाएँ सबसे ऊपर हैं, फिर दिक्कत वाले रिकॉर्ड। J और K से चलें, Enter से खोलें, Ctrl K से खोजें।")}</p>
      </div>
    </>
  );
}
