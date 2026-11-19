// The voice chain (VOI-1, ADR-0004, ADR-0032): an item's pre-rendered clip first when it has one,
// then the phone's voice, then text and pictures. Items with no clip start with the phone's voice. Nothing ever waits on audio: a tier gets 1.5 s to start, then the next one
// takes over, and the screen works throughout.
import type { SpokenLine } from '../language';

export const VOICE_START_TIMEOUT_MS = 1500;

export type VoicePhase = 'idle' | 'trying' | 'speaking' | 'text_only';
export type VoiceRoute = 'device' | 'clip' | null;

export interface VoiceStatus {
  key: string | null;
  phase: VoicePhase;
  route: VoiceRoute;
}

export interface VoiceOut {
  /** Speaks one whole item, replacing anything already playing. Never throws. */
  say(line: SpokenLine): void;
  stop(): void;
  getStatus(): VoiceStatus;
  subscribe(listener: () => void): () => void;
}

/** Plays one source. Resolves once sound starts and rejects if it cannot. */
export interface VoicePlayer {
  start(line: SpokenLine, onEnd: () => void): Promise<void>;
  stop(): void;
}

export interface VoiceChainOptions {
  device: VoicePlayer;
  clip: VoicePlayer;
  startTimeoutMs?: number;
}

const IDLE: VoiceStatus = { key: null, phase: 'idle', route: null };

export function createVoiceChain(options: VoiceChainOptions): VoiceOut {
  const timeoutMs = options.startTimeoutMs ?? VOICE_START_TIMEOUT_MS;
  let status = IDLE;
  let turn = 0;
  const listeners = new Set<() => void>();

  const publish = (next: VoiceStatus) => {
    status = next;
    listeners.forEach((listener) => listener());
  };

  const stopPlayers = () => {
    options.device.stop();
    options.clip.stop();
  };

  const attempt = (player: VoicePlayer, line: SpokenLine, onEnd: () => void): Promise<boolean> =>
    new Promise((resolve) => {
      const timer = setTimeout(() => {
        player.stop();
        resolve(false);
      }, timeoutMs);
      player.start(line, onEnd).then(
        () => {
          clearTimeout(timer);
          resolve(true);
        },
        () => {
          clearTimeout(timer);
          resolve(false);
        },
      );
    });

  const run = async (line: SpokenLine, mine: number) => {
    const onEnd = () => {
      if (mine === turn) publish({ key: line.key, phase: 'idle', route: null });
    };
    const deviceTier: [VoiceRoute, VoicePlayer, boolean] = ['device', options.device, line.deviceText !== null];
    const clipTier: [VoiceRoute, VoicePlayer, boolean] = ['clip', options.clip, line.clipUrl !== null];
    // ADR-0032: an item with a clip and no slots plays its clip first. A slotted item starts with the phone's
    // voice so the values are heard; its no-number clip is the fallback. No clip: the phone's voice first.
    const tiers = line.clipUrl !== null && !line.slotted ? [clipTier, deviceTier] : [deviceTier, clipTier];
    for (const [route, player, available] of tiers) {
      if (!available) continue;
      const started = await attempt(player, line, onEnd);
      if (mine !== turn) {
        if (started) player.stop();
        return;
      }
      if (started) {
        publish({ key: line.key, phase: 'speaking', route });
        return;
      }
    }
    publish({ key: line.key, phase: 'text_only', route: null });
  };

  return {
    say(line) {
      turn += 1;
      stopPlayers();
      publish({ key: line.key, phase: 'trying', route: null });
      void run(line, turn);
    },
    stop() {
      turn += 1;
      stopPlayers();
      publish(IDLE);
    },
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
