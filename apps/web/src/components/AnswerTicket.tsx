import { useState } from "react";
import { useText } from "../lib/prefs";
import type { Ticket } from "../lib/types";

/** Records a human expert's answer. The role is required, so the answer is never anonymous. */
export function AnswerTicket({ ticket, busy, onAnswer }: { ticket: Ticket; busy: boolean; onAnswer: (note: string, role: string) => void }) {
  const t = useText();
  const [note, setNote] = useState("");
  const [role, setRole] = useState(ticket.escalate_to);
  return (
    <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); onAnswer(note, role); }}>
      <label className="block"><span className="font-semibold">{t("Answer", "जवाब")}</span><textarea className="field mt-1" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <label className="block"><span className="font-semibold">{t("Role of the person answering", "जवाब देने वाले का पद")}</span><input className="field mt-1" value={role} onChange={(e) => setRole(e.target.value)} /></label>
      <button className="btn btn-primary" disabled={busy || !note.trim() || !role.trim()}>{t("Send answer to the worker", "वर्कर को जवाब भेजें")}</button>
    </form>
  );
}
