import { create } from "zustand";
import { OfflineError, sendAction, type Action } from "./api";
import { db } from "./db";
import type { Session } from "./types";

export interface Queued {
  id: string;
  sessionId: string;
  action: Action;
  at: number;
  /** Why the server turned it down. The item stays here until the worker decides. */
  refused?: string;
}

interface QueueState {
  items: Queued[];
  sending: boolean;
  load: () => Promise<void>;
  add: (sessionId: string, action: Action) => Promise<void>;
  discard: (id: string) => Promise<void>;
  /** Sends waiting items in order. Stops at the first sign of no connection. */
  flush: (onSent: (session: Session) => void) => Promise<void>;
}

const byTime = (a: Queued, b: Queued) => a.at - b.at;

export const useQueue = create<QueueState>()((set, get) => ({
  items: [],
  sending: false,
  load: async () => set({ items: (await db.all<Queued>("queue")).sort(byTime) }),
  add: async (sessionId, action) => {
    const last = get().items.at(-1)?.at ?? 0;
    await db.put("queue", { id: crypto.randomUUID(), sessionId, action, at: Math.max(Date.now(), last + 1) });
    await get().load();
  },
  discard: async (id) => {
    await db.remove("queue", id);
    await get().load();
  },
  flush: async (onSent) => {
    if (get().sending) return;
    set({ sending: true });
    try {
      for (const item of get().items.filter((i) => !i.refused)) {
        try {
          onSent(await sendAction(item.sessionId, item.action, item.id));
          await db.remove("queue", item.id);
        } catch (error) {
          if (error instanceof OfflineError) break;
          await db.put("queue", { ...item, refused: error instanceof Error ? error.message : String(error) });
        }
      }
      await get().load();
    } finally {
      set({ sending: false });
    }
  },
}));
