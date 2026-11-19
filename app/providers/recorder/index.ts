// Recording the student's own name (PRO-3, row 38): a short clip, three seconds at most, made on
// the phone with the student's own voice. It is never synthesised. The concrete recorder sits behind this
// interface and is wired at the app root.

export const NAME_CLIP_MAX_MS = 3000;

export type RecordFailure = 'denied' | 'unsupported' | 'failed';

export class RecordError extends Error {
  constructor(readonly kind: RecordFailure) {
    super(kind);
  }
}

export interface RecordedClip {
  bytes: Uint8Array;
  mime: string;
  /** Length in milliseconds, never more than NAME_CLIP_MAX_MS. */
  ms: number;
}

export interface ClipRecorder {
  supported(): boolean;
  /** Records until `maxMs`, then stops by itself. Rejects with RecordError (for example when the microphone is refused). */
  record(maxMs: number): Promise<RecordedClip>;
  /** Plays a stored clip and resolves when it ends (or cannot play). Never rejects. */
  play(clip: { bytes: Uint8Array; mime: string }): Promise<void>;
  stop(): void;
}
