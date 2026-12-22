import { create } from "zustand";

export interface Toast { id: number; text: string; undo?: () => void }
interface Toasts { items: Toast[]; show: (text: string, undo?: () => void) => void; close: (id: number) => void }

const SECONDS = 6;
let next = 1;

export const useToasts = create<Toasts>()((set, get) => ({
  items: [],
  show: (text, undo) => {
    const id = next++;
    set({ items: [...get().items.slice(-2), { id, text, undo }] });
    setTimeout(() => get().close(id), SECONDS * 1000);
  },
  close: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));
