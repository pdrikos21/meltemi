import { useSyncExternalStore } from "react";

export type Toast = { id: number; text: string };

/** Long enough to read two short sentences without hurry */
const VISIBLE_MS = 6_000;

let toasts: Toast[] = [];
let lastId = 0;
const listeners = new Set<() => void>();

function change(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

/**
 * Says for a moment that something worked. It survives a change of screen, because it lives outside of all of them.
 * Problems and instructions do not belong here: they stay on the page until the person has dealt with them.
 */
export function showToast(text: string) {
  const id = ++lastId;
  // Never more than three, or they would cover the page
  change([...toasts, { id, text }].slice(-3));
  setTimeout(() => closeToast(id), VISIBLE_MS);
}

export const closeToast = (id: number) => change(toasts.filter((toast) => toast.id !== id));
export const closeAllToasts = () => change([]);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts);
