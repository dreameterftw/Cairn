import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { api, OfflineError, sendAction, type Action } from "./api";
import { db } from "./db";
import { useQueue } from "./queue";
import type { Session } from "./types";

/** Reads from the server, and falls back to the copy saved on this phone. */
async function readSession(id: string): Promise<Session> {
  try {
    const session = await api.session(id);
    await db.put("sessions", session);
    return session;
  } catch (error) {
    const saved = error instanceof OfflineError ? await db.get<Session>("sessions", id) : undefined;
    if (saved) return { ...saved, reply: null };
    throw error;
  }
}

/** One record, plus the single way to change it. Changes wait on the phone when offline. */
export function useSession(id: string) {
  const queries = useQueryClient();
  const queue = useQueue();
  const waiting = queue.items.filter((i) => i.sessionId === id);
  const query = useQuery({ queryKey: ["session", id], queryFn: () => readSession(id), networkMode: "always" });

  /** Words of the recording being processed, as they are recognised. */
  const [hearing, setHearing] = useState("");

  const store = useCallback((session: Session) => {
    queries.setQueryData(["session", session.id], session);
    void db.put("sessions", session);
  }, [queries]);

  const action = useMutation({
    networkMode: "always",
    mutationFn: async (a: Action) => {
      if (useQueue.getState().items.some((i) => i.sessionId === id && !i.refused)) {
        await useQueue.getState().add(id, a);
        return null;
      }
      try {
        return await sendAction(id, a, crypto.randomUUID(), (words) => setHearing((all) => `${all} ${words}`.trim()));
      } catch (error) {
        if (!(error instanceof OfflineError)) throw error;
        await useQueue.getState().add(id, a);
        return null;
      }
    },
    onSuccess: (session) => { if (session) store(session); },
    onSettled: () => setHearing(""),
  });

  const { flush, load } = queue;
  useEffect(() => {
    const send = () => void flush(store);
    void load().then(send);
    window.addEventListener("online", send);
    const timer = setInterval(send, 10_000);
    return () => { window.removeEventListener("online", send); clearInterval(timer); };
  }, [flush, load, store]);

  return { query, session: query.data, act: action.mutateAsync, busy: action.isPending, doing: action.isPending ? action.variables : undefined, hearing, error: action.error, waiting };
}
