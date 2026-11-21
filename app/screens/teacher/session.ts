// The signed-in teacher's token, held in memory only (CONTRACTS §6.5): a reload signs them out, and nothing
// about it is ever written to storage. The auth card sets it and the class page reads it.
import { useSyncExternalStore } from 'react';

let current: string | null = null;
const listeners = new Set<() => void>();

export const teacherSession = {
  get: () => current,
  set(token: string | null) {
    current = token;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useTeacherToken(): [string | null, (token: string | null) => void] {
  const token = useSyncExternalStore(teacherSession.subscribe, teacherSession.get);
  return [token, teacherSession.set];
}
