// Speech to text for Ask (VIN-1, ADR-0008). Online only. The words come back to the student to read and
// change before anything is sent. The chosen implementation sits behind this interface; keys, if any, stay on the server.

export type ListenFailure = 'denied' | 'no_speech' | 'offline' | 'failed';

export class ListenError extends Error {
  constructor(readonly kind: ListenFailure) {
    super(kind);
  }
}

export interface SpeechIn {
  /** The phone can turn speech into words in at least one language. */
  supported(): boolean;
  /** Listens once in the given language (for example `hi-IN`) and resolves with the words. Rejects with ListenError. */
  listen(lang: string): Promise<string>;
  cancel(): void;
}
