import { useSyncExternalStore } from "react";

export type Toast = { id: number; kind: "pending" | "success" | "error"; text: string; hash?: string };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

export function dismiss(id: number) {
  emit(toasts.filter((t) => t.id !== id));
}

/** Adds a toast, or replaces the one with the same id. Finished toasts leave on their own. */
export function toast(next: Omit<Toast, "id">, id = nextId++) {
  const entry = { ...next, id };
  emit(toasts.some((t) => t.id === id) ? toasts.map((t) => (t.id === id ? entry : t)) : [...toasts, entry]);
  if (next.kind !== "pending") setTimeout(() => dismiss(id), next.kind === "error" ? 8000 : 5000);
  return id;
}

export const useToasts = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );
