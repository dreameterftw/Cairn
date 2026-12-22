import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { Empty, ErrorNote, Loading } from "../../components/states";
import { StoneStack } from "../../components/StoneStack";
import { IssueCard } from "../../components/worker/IssueCard";
import { PhotoButton } from "../../components/worker/PhotoButton";
import { PromptActions } from "../../components/worker/PromptActions";
import type { Action } from "../../lib/api";
import { stoneState } from "../../lib/format";
import { usePick, useText } from "../../lib/prefs";
import { useToasts } from "../../lib/toast";
import type { Issue, Session } from "../../lib/types";
import { useSession } from "../../lib/useSession";

interface FixProps { session: Session; busy: boolean; act: (a: Action) => void }

function FixAction({ issue, session, busy, act }: FixProps & { issue: Issue }) {
  const pick = usePick();
  const navigate = useNavigate();
  const fact = session.facts.find((f) => f.field === issue.field);
  if (issue.fix.action === "wait_expert" || !issue.field || !fact) return <p className="text-muted">{pick(issue.fix.label)}</p>;
  const { field } = issue;
  switch (issue.fix.action) {
    case "confirm":
    case "choose":
      return <PromptActions session={session} busy={busy} act={act} prompt={{ kind: issue.fix.action, fields: [field], options: fact.options, text: issue.message, step_id: null, hint: null }} />;
    case "take_photo":
      return <PhotoButton label={pick(issue.fix.label)} disabled={busy} onPhoto={(photo) => act({ kind: "photo", field, photo })} />;
    case "blur_faces":
      return <button className="btn btn-primary w-full" disabled={busy} onClick={() => act({ kind: "blur", photoId: String(fact.value) })}>{pick(issue.fix.label)}</button>;
    case "say_again":
      return <button className="btn btn-primary w-full" disabled={busy} onClick={() => navigate(`/app/s/${session.id}?fix=${field}`)}>{pick(issue.fix.label)}</button>;
  }
}

function IssueList({ title, issues, later, onLater, ...rest }: FixProps & { title: string; issues: Issue[]; later: string[]; onLater: (i: Issue) => void }) {
  const navigate = useNavigate();
  if (!issues.length) return null;
  const ordered = [...issues.filter((i) => !later.includes(i.id)), ...issues.filter((i) => later.includes(i.id))];
  return (
    <section className="mt-8">
      <h2 className="text-2xl">{title}</h2>
      <ul className="mt-3 space-y-3">
        {ordered.map((i) => (
          <IssueCard key={i.id} issue={i} onFix={i.field ? () => navigate(`/app/s/${rest.session.id}?fix=${i.field}`) : undefined} onLater={issues.length > 1 && !later.includes(i.id) ? () => onLater(i) : undefined}>
            <FixAction issue={i} {...rest} />
          </IssueCard>
        ))}
      </ul>
    </section>
  );
}

export default function Issues() {
  const { id = "" } = useParams();
  const t = useText();
  const pick = usePick();
  const { query, session, act, busy, error } = useSession(id);
  const show = useToasts((s) => s.show);
  const [later, setLater] = useState<string[]>([]);
  if (query.isPending) return <Loading />;
  if (!session) return <main className="p-5"><ErrorNote error={query.error} onRetry={() => void query.refetch()} /></main>;
  const send = (a: Action) => void act(a).catch(() => undefined);
  const defer = (i: Issue) => {
    setLater((all) => [...all, i.id]);
    show(t("Moved to the end. Still open.", "आख़िर में रखा। अभी बाकी है।"), () => setLater((all) => all.filter((x) => x !== i.id)));
  };
  const shared = { session, busy, act: send, later, onLater: defer };
  const answered = session.tickets.filter((x) => x.status === "resolved");
  return (
    <main className="flex-1 px-5 pb-10 pt-3">
      <Link viewTransition to={`/app/s/${id}`} className="-ml-2 inline-flex min-h-12 items-center gap-1 rounded-full px-2 pr-4 no-underline hover:bg-sunk"><Icon name="back" />{t("Back to the job", "काम पर लौटें")}</Link>
      <h1 className="mt-3 text-3xl">{t("Open items", "बाकी चीज़ें")}</h1>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
      <div>
      {error && <div className="mt-4"><ErrorNote error={error} /></div>}
      {!session.issues.length && <div className="mt-6"><Empty title={t("Nothing is open", "कुछ बाकी नहीं")}>{t("Every required item is recorded and checked.", "हर ज़रूरी चीज़ दर्ज और जाँची जा चुकी है।")}</Empty></div>}
      <IssueList title={t("Fix these first", "पहले इन्हें ठीक करें")} issues={session.issues.filter((i) => i.severity === "blocker")} {...shared} />
      <IssueList title={t("Worth a look", "एक बार देख लें")} issues={session.issues.filter((i) => i.severity === "warning")} {...shared} />
      {answered.length > 0 && (
        <section className="mt-8"><h2 className="text-2xl">{t("Answers from people", "लोगों के जवाब")}</h2>
          <ul className="mt-3 space-y-3">{answered.map((x) => <li key={x.id} className="panel"><p className="text-muted">{x.question}</p><p className="mt-1 text-lg font-semibold">{x.answer}</p><p className="text-muted">{x.answered_by}</p></li>)}</ul>
        </section>
      )}
      </div>
      <div className="lg:sticky lg:top-4">
      <section className="mt-10 lg:mt-8"><h2 className="text-2xl">{t("Your cairn so far", "अब तक का काम")}</h2>
        <div className="mx-auto mt-5 max-w-sm"><StoneStack items={session.facts.filter((f) => f.required || f.value !== null).map((f) => ({ id: f.field, label: pick(f.label), detail: f.display ? pick(f.display) : t("Not recorded", "दर्ज नहीं"), state: stoneState(f) }))} /></div>
      </section>
      <Link viewTransition to={`/app/s/${id}/dossier`} className="btn btn-dark mt-8 w-full text-lg">{t("See the report", "रिपोर्ट देखें")}</Link>
      </div>
      </div>
    </main>
  );
}
