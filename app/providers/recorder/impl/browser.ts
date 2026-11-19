// MediaRecorder and an audio element. The microphone is released as soon as the clip is made.
import { RecordError, type ClipRecorder } from '../index';

export function createBrowserRecorder(): ClipRecorder {
  let stopNow: (() => void) | null = null;
  let audio: HTMLAudioElement | null = null;
  return {
    supported: () => typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    async record(maxMs) {
      if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) throw new RecordError('unsupported');
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        throw new RecordError('denied');
      }
      return new Promise((resolve, reject) => {
        const recorder = new MediaRecorder(stream);
        const parts: Blob[] = [];
        const started = performance.now();
        const timer = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), maxMs);
        stopNow = () => recorder.state !== 'inactive' && recorder.stop();
        recorder.ondataavailable = (event) => event.data.size > 0 && parts.push(event.data);
        recorder.onerror = () => {
          clearTimeout(timer);
          stream.getTracks().forEach((track) => track.stop());
          reject(new RecordError('failed'));
        };
        recorder.onstop = () => {
          clearTimeout(timer);
          stopNow = null;
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(parts, { type: recorder.mimeType });
          void blob.arrayBuffer().then(
            (buffer) =>
              resolve({
                bytes: new Uint8Array(buffer),
                mime: recorder.mimeType || 'audio/webm',
                ms: Math.max(1, Math.min(maxMs, Math.round(performance.now() - started))),
              }),
            () => reject(new RecordError('failed')),
          );
        };
        recorder.start();
      });
    },
    play(clip) {
      return new Promise<void>((resolve) => {
        const url = URL.createObjectURL(new Blob([Uint8Array.from(clip.bytes)], { type: clip.mime }));
        const element = new Audio(url);
        audio = element;
        const done = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        element.onended = done;
        element.onerror = done;
        element.play().catch(done);
      });
    },
    stop() {
      stopNow?.();
      audio?.pause();
    },
  };
}
