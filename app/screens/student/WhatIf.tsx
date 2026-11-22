// "What if I...?" (DOCS-2, row 64): on a Near opportunity, tick any of its missing steps and see, live, which opportunities would
// change status. The engine runs on a copy of the profile, so nothing is saved by ticking; only "Yes, I did this" saves, as the
// same stored answers the checklist or the interview write. A wait (an age gap) is tried by moving the clock on the copy.
import { Lightbulb, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { OpportunityResult, Status } from '../../core';
import { useLabel } from '../shell/labels';
import { useApp } from '../state/AppContext';
import type { OpportunityRecord } from '../state/content';
import { confirmSteps, documentStep, simulate, waitUntil, whatIfSteps, type StatusChange, type WhatIfStep } from '../state/what-if';
import { formatParams } from './common';

const STATUS_KEY: Record<Status, string> = {
  eligible: 'ui.status_eligible',
  near: 'ui.status_near',
  need_info: 'ui.status_need_info',
  not_eligible: 'ui.status_not_eligible',
};

/** The changes a trial would make, one line each, or the sentence that nothing else changes. */
export function WhatIfChanges({ changes }: { changes: StatusChange[] }) {
  const { t, pack } = useApp();
  const label = useLabel();
  if (changes.length === 0) return <p className="ll-note">{label('ui.whatif_none', 'Nothing else changes.')}</p>;
  const nameOf = (id: string) => {
    const key = pack?.opportunities.find((record) => record.opportunity_id === id)?.name_key ?? `opp.${id}.name`;
    return t(key);
  };
  return (
    <ul className="ll-plain ll-whatif__results" data-testid="whatif-results">
      {changes.map((change) => (
        <li key={change.opportunity_id} className="ll-whatif__change" data-testid={`whatif-change-${change.opportunity_id}`} data-from={change.from} data-to={change.to}>
          {label('ui.whatif_change', '{name}: {from} to {to}', { name: nameOf(change.opportunity_id), from: t(STATUS_KEY[change.from]), to: t(STATUS_KEY[change.to]) })}
        </li>
      ))}
    </ul>
  );
}

export function WhatIfPanel({ result, record }: { result: OpportunityResult; record: OpportunityRecord }) {
  const { session, pack, now, t, bundle, update } = useApp();
  const label = useLabel();
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const input = session?.state.input;
  const steps = useMemo(() => whatIfSteps(result, record), [result, record]);
  const until = useMemo(() => (input && pack ? waitUntil(input, pack, now(), result) : null), [input, pack, result]);
  const wait = result.gaps.find((gap) => gap.fix_type === 'wait');
  const chosen = steps.filter((step) => ticked.includes(step.condition_id));
  const waiting = wait !== undefined && ticked.includes(wait.condition_id);
  const run = useMemo(() => (input && pack && open ? simulate(input, pack, now(), chosen, waiting ? until : null) : null), [input, pack, open, ticked, until]);
  if (!input || !pack || result.status !== 'near' || (steps.length === 0 && !(wait && until))) return null;

  const locale = bundle?.speechLang ?? 'en-IN';
  const toggle = (id: string, on: boolean) => setTicked((current) => (on ? [...current, id] : current.filter((item) => item !== id)));
  const close = () => {
    setOpen(false);
    setTicked([]);
  };
  const save = (saved: WhatIfStep[]) => {
    void update((state, at) => confirmSteps(state, saved, at)).then(close);
  };
  const row = (id: string, stepKey: string, params: Parameters<typeof formatParams>[0]) => (
    <label className="ll-check-row" key={id}>
      <input type="checkbox" checked={ticked.includes(id)} data-testid={`whatif-step-${id}`} onChange={(event) => toggle(id, event.target.checked)} />
      <span>{t(stepKey, formatParams(params, locale))}</span>
    </label>
  );

  return (
    <section className="ll-section ll-whatif" data-testid="whatif">
      <button type="button" className="ll-action ll-action--quiet" aria-expanded={open} data-testid="whatif-open" onClick={() => (open ? close() : setOpen(true))}>
        <Lightbulb aria-hidden="true" size={20} />
        {label('ui.whatif_open', 'What if I...?')}
      </button>
      {open && (
        <div className="ll-card ll-whatif__panel" data-testid="whatif-panel">
          <div className="ll-whatif__steps">
            {steps.map((step) => {
              const gap = result.gaps.find((candidate) => candidate.condition_id === step.condition_id);
              return gap ? row(step.condition_id, gap.step_key, gap.params) : null;
            })}
            {wait && until && row(wait.condition_id, wait.step_key, wait.params)}
          </div>
          {run && <WhatIfChanges changes={run.changes} />}
          <div className="ll-whatif__actions">
            {chosen.length > 0 && (
              <button type="button" className="ll-action" data-testid="whatif-confirm" onClick={() => save(chosen)}>
                {label('ui.whatif_confirm', 'Yes, I did this')}
              </button>
            )}
            <button type="button" className="ll-textbtn" data-testid="whatif-close" onClick={close}>
              <X aria-hidden="true" size={18} />
              {label('ui.whatif_close', 'Close')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** On the document wallet: what would change if the student had this one document. "I have it" on the card is the confirm. */
export function WhatIfDocument({ documentId }: { documentId: string }) {
  const { session, pack, now } = useApp();
  const label = useLabel();
  const [open, setOpen] = useState(false);
  const input = session?.state.input;
  const run = useMemo(() => (input && pack && open ? simulate(input, pack, now(), [documentStep(documentId)]) : null), [input, pack, open, documentId]);
  return (
    <div className="ll-whatif">
      <button type="button" className="ll-textbtn" aria-expanded={open} data-testid={`whatif-doc-${documentId}`} onClick={() => setOpen((value) => !value)}>
        <Lightbulb aria-hidden="true" size={18} />
        {label('ui.whatif_open', 'What if I...?')}
      </button>
      {run && <WhatIfChanges changes={run.changes} />}
    </div>
  );
}
