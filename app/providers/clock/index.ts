// The app's clock on the phone. The engine never reads time itself (TIM-1): screens pass
// it the value from here.
import type { Clock } from '../../core';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const systemClock: Clock = {
  now: () => new Date(Date.now() + IST_OFFSET_MS).toISOString().replace(/\.\d+Z$/, '+05:30'),
};
