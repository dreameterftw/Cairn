import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Bilingual } from "./types";

interface Recent { id: string; title: Bilingual; at: string }

/** Records started on this phone, so an interrupted job is one tap away. */
export const useRecents = create<{ items: Recent[]; add: (r: Recent) => void; remove: (id: string) => void }>()(
  persist(
    (set) => ({
      items: [],
      add: (r) => set((s) => ({ items: [r, ...s.items.filter((i) => i.id !== r.id)].slice(0, 10) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
    }),
    { name: "cairn-recents" },
  ),
);
