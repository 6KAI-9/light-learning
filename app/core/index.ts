// The public face of app/core (CONTRACTS §1). Screens and tests outside app/core import from here.
export * from './types';
export { DEMO_NOW, fixedClock, istDate, type Clock } from './clock';
export { evaluateOpportunities } from './engine/evaluate';
export { nextInterviewStep } from './interview/next';
export {
  buildProgressSnapshot,
  journeyStage,
  updateGapTracker,
  type GapTracker,
  type JourneyStage,
  type ProgressFacts,
  type ProgressSnapshot,
} from './sync/progress';
export {
  eventAllowedForSync,
  type ConsentLevel,
  type SyncEvent,
  type SyncRefusal,
  type SyncVerdict,
} from './sync/payload';
export { consentGrantor, type ConsentGrantor } from './sync/consent';
export {
  reconcileAskAnswer,
  type AskCitation,
  type AskContradiction,
  type AskDisplay,
  type AskResponse,
} from './ask/reconcile';
export {
  KDF_ITERATIONS,
  createProfileVault,
  openNameClip,
  openPhoto,
  sealNameClip,
  sealPhoto,
  sealProfileState,
  unlockProfileVault,
  type PickerData,
  type RecordKind,
  type SealedBlock,
  type UnlockResult,
  type VaultSession,
} from './vault/vault';
export { PHOTO_MAX_PX, isAllowedPhoto, readPhotoHeader, type PhotoHeader } from './vault/photo';
