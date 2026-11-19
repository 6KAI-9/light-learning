// The local error log (DEM-3, row 28). It stays on the phone: a short, capped list of what failed and where,
// never an answer, a name or a profile ID. Nothing here is sent anywhere.
export interface ErrorEntry {
  at: string;
  where: string;
  message: string;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ErrorLog {
  record(error: unknown, where: string): void;
  list(): ErrorEntry[];
  clear(): void;
}

export const ERROR_LOG_KEY = 'll-error-log';
export const ERROR_LOG_MAX = 50;
const MESSAGE_MAX = 200;

/** Only the route's shape is logged: IDs in the path are dropped. */
export const placeOf = (path: string): string => path.split('/').slice(0, 2).join('/') || '/';

export function messageOf(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.slice(0, MESSAGE_MAX);
}

export function createErrorLog(store: KeyValueStore | null, now: () => string): ErrorLog {
  let memory: ErrorEntry[] = [];
  const read = (): ErrorEntry[] => {
    try {
      const raw = store?.getItem(ERROR_LOG_KEY);
      return raw ? (JSON.parse(raw) as ErrorEntry[]) : memory;
    } catch {
      return memory;
    }
  };
  const write = (entries: ErrorEntry[]) => {
    memory = entries;
    try {
      store?.setItem(ERROR_LOG_KEY, JSON.stringify(entries));
    } catch {
      // A full or blocked store must never cause a second failure; the list stays in memory.
    }
  };
  return {
    record: (error, where) => write([...read(), { at: now(), where, message: messageOf(error) }].slice(-ERROR_LOG_MAX)),
    list: read,
    clear: () => write([]),
  };
}
