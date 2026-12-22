import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AnswerTicket } from "../../components/AnswerTicket";
import { PasscodeForm } from "../../components/ConsoleShell";
import { UrgentTag } from "../../components/UrgentTag";
import { Empty, ErrorNote, Loading } from "../../components/states";
import { api } from "../../lib/api";
import { when } from "../../lib/format";
import { usePick, usePrefs, useText } from "../../lib/prefs";
import { needsPasscode, review, usePasscode, type EscalationItem } from "../../lib/review";

function Item({ item }: { item: EscalationItem }) {
  const t = useText();
  const pick = usePick();
  const lang = usePrefs((s) => s.lang);
  const queries = useQueryClient();
  const { ticket } = item;
  const answer = useMutation({
    mutationFn: ({ note, role }: { note: string; role: string }) => review.decide(item.session_id, { action: "resolve_escalation", ticket_id: ticket.id, note, answered_by: role }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ["escalations"] }),
  });
  return (
    <li className="panel">
      {ticket.urgent && ticket.status === "open" && <div className="mb-2"><UrgentTag /></div>}
      <p className="text-muted">{pick(item.title)}. {t(`For: ${ticket.escalate_to}`, `किसके लिए: ${ticket.escalate_to}`)}, {when(ticket.at, lang)}{item.synthetic && ` · ${t("synthetic demo", "कृत्रिम डेमो")}`}</p>
      <h2 className="mt-1 text-2xl">“{ticket.question}”</h2>
      <p className="mt-3"><span className="text-muted">{t("Recorded so far: ", "अब तक दर्ज: ")}</span>{ticket.context}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {ticket.evidence_refs.filter((r) => r.startsWith("photo_")).map((r) => <img key={r} src={api.photoUrl(item.session_id, r)} alt={t("Photo from the record", "रिकॉर्ड की फ़ोटो")} className="h-20 rounded-xl" />)}
        <Link className="font-semibold" to={`/review/${item.session_id}`}>{t("Open the full record", "पूरा रिकॉर्ड खोलें")}</Link>
      </div>
      {ticket.status === "open" ? <AnswerTicket ticket={ticket} busy={answer.isPending} onAnswer={(note, role) => answer.mutate({ note, role })} /> : <p className="mt-3 text-lg"><strong>{ticket.answered_by}:</strong> {ticket.answer}</p>}
      {answer.isError && <div className="mt-3"><ErrorNote error={answer.error} /></div>}
    </li>
  );
}

export default function Escalations() {
  const t = useText();
  const code = usePasscode((s) => s.code);
  const list = useQuery({ queryKey: ["escalations", code], queryFn: review.escalations });
  if (needsPasscode(list.error)) return <PasscodeForm />;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="display text-5xl">{t("Expert questions", "विशेषज्ञ के सवाल")}</h1>
      <p className="mt-1 text-muted">{t("Cairn declined these. A qualified person has to answer.", "Cairn ने इनका जवाब नहीं दिया। योग्य व्यक्ति को जवाब देना होगा।")}</p>
      {list.isPending && <Loading />}
      {list.isError && <div className="mt-5"><ErrorNote error={list.error} onRetry={() => void list.refetch()} /></div>}
      {list.data?.length === 0 && <div className="mt-6"><Empty title={t("No questions waiting", "कोई सवाल बाकी नहीं")}>{t("Questions about safety, quality, permission or money appear here.", "सुरक्षा, गुणवत्ता, अनुमति या पैसे के सवाल यहाँ दिखेंगे।")}</Empty></div>}
      <ul className="mt-6 space-y-5">{list.data?.map((i) => <Item key={i.ticket.id} item={i} />)}</ul>
    </div>
  );
}
