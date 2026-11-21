// Context-aware voice (VOX-1, row 52): picks what to say from where the student is, and plays it
// through the gate (once per visit, never over another prompt, never when muted). The choice itself is
// pure and lives in app/providers/voice/prompts.ts.
import { useEffect, useMemo, useRef } from 'react';
import { nextInterviewStep } from '../../core';
import type { VoiceOut } from '../../providers/voice';
import { createPromptGate, type PromptGate } from '../../providers/voice/gate';
import { nextVariant, variantCount, voxLines, voxState, type VoxInput, type VoxLine, type VoxState } from '../../providers/voice/prompts';
import { useApp } from './AppContext';
import { useMuted } from './muted';

const LAST_KEY = 'll.vox.last';
const DAY_MS = 86_400_000;

const gates = new WeakMap<VoiceOut, PromptGate>();
function gateFor(voice: VoiceOut): PromptGate {
  let gate = gates.get(voice);
  if (!gate) {
    gate = createPromptGate(voice);
    gates.set(voice, gate);
  }
  return gate;
}

function readLast(): Partial<Record<VoxState, number>> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Partial<Record<VoxState, number>>) : {};
  } catch {
    return {};
  }
}

function rememberVariant(state: VoxState, variant: number): void {
  try {
    window.localStorage.setItem(LAST_KEY, JSON.stringify({ ...readLast(), [state]: variant }));
  } catch {
    // Without storage the same sentence may come twice in a row; harmless.
  }
}

/** Whole days between two ISO instants, or null if either is missing or unreadable. */
export function daysBetween(earlier: string | null, later: string): number | null {
  if (!earlier) return null;
  const from = Date.parse(earlier);
  const to = Date.parse(later);
  return Number.isNaN(from) || Number.isNaN(to) ? null : Math.max(0, Math.floor((to - from) / DAY_MS));
}

/** What the voice should say now, or nothing. Returns true when the pack has a `vox.*` sentence for this moment;
 *  a screen then skips the line it said before VOX-1 (a pack without the new items behaves as it did). */
export function useVox(enabled = true): boolean {
  const { bundle, session, profiles, evaluation, settings, services, pack, now } = useApp();
  const visit = useRef(`${Date.now()}-${Math.random()}`);
  const chosen = useRef<{ state: VoxState; variant: number } | null>(null);
  const mutedNow = useMuted();
  const muted = useRef(mutedNow);
  muted.current = mutedNow;
  const gate = gateFor(services.voice);
  const have = (key: string) => bundle?.has(key) === true;

  const complete = useMemo(
    () => (session && pack ? nextInterviewStep(session.state.input, pack, now()).type === 'done' : false),
    // The next step only changes with the answers or the pack.
    [session?.state.input, pack],
  );
  // A brand-new profile has nothing to come "back" to; the screen keeps its own first line.
  const returning = session !== null && !session.fresh;
  const input: VoxInput = {
    profileCount: profiles.length,
    student:
      session !== null && returning
        ? {
            name: session.profile.first_name,
            interviewComplete: complete,
            matches: evaluation?.shown.length ?? 0,
            closingSoon: evaluation ? evaluation.shown.filter((id) => evaluation.results.find((result) => result.opportunity_id === id)?.timing.state === 'closing_soon').length : 0,
            daysAway: daysBetween(session.profile.last_used_at, now()),
          }
        : null,
  };
  const state: VoxState | null = !enabled || (session !== null && !returning) ? null : voxState(input);

  // The variant is chosen once for each state in a visit, so a re-render never changes the sentence.
  if (state !== null && chosen.current?.state !== state) chosen.current = { state, variant: nextVariant(readLast()[state] ?? null, variantCount(state, have), settings.demo) };
  if (state === null) chosen.current = null;

  let lines: VoxLine[] = [];
  if (state !== null && chosen.current) {
    lines = voxLines(input, chosen.current.variant, have);
  }
  const signature = state !== null && lines.length > 0 ? state : null;

  useEffect(() => {
    if (!bundle || state === null || lines.length === 0 || !chosen.current) return;
    const spoken = lines.map((line) => bundle.spoken(line.key, line.values));
    gate.offer(`${visit.current}:${state}`, spoken, muted.current);
    if (!muted.current) rememberVariant(state, chosen.current.variant);
    return () => gate.cancel();
    // The state is what starts a prompt; `lines` is rebuilt every render.
  }, [signature, bundle]);

  return signature !== null;
}
