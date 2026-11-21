// Matches, in the engine's order (ENG-6, TIM-1). Not eligible stays behind "See all".
import { ChevronRight, Flag, Info } from 'lucide-react';
import { useState } from 'react';
import type { OpportunityResult, Timing } from '../../core';
import type { SlotValues } from '../../providers/language';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { heardTally } from '../state/profile-state';
import { formatDate, formatMonth, Frame, SpeakerButton, StatusChip, useSpeakOnShow } from './common';

export function timingLine(timing: Timing, locale: string): { key: string; values?: SlotValues } {
  if (timing.state === 'closing_soon' && timing.closes_on) {
    return { key: timing.label_key, values: { date: formatDate(timing.closes_on, locale) } };
  }
  if (timing.state === 'opens_later' && timing.opens_on) {
    return { key: timing.label_key, values: { date: formatDate(timing.opens_on, locale) } };
  }
  return { key: timing.label_key };
}

/** Last cycle's month, always labelled as last cycle and never as this year's date (TIM-2). */
export function lastCycleLine(timing: Timing, locale: string): { key: string; values: SlotValues } | null {
  const month = timing.last_cycle?.opened_month;
  return month ? { key: 'timing.last_cycle', values: { month: formatMonth(month, locale) } } : null;
}

function MatchCard({ result, nameKey }: { result: OpportunityResult; nameKey: string }) {
  const { t, bundle } = useApp();
  const router = useRouter();
  const locale = bundle?.speechLang ?? 'en-IN';
  const timing = timingLine(result.timing, locale);
  return (
    <button
      type="button"
      className="ll-match"
      data-testid={`match-${result.opportunity_id}`}
      data-status={result.status}
      data-timing={result.timing.state}
      onClick={() => router.go(`/opportunity/${result.opportunity_id}`)}
    >
      <span className="ll-match__body">
        <span className="ll-match__name">{t(nameKey)}</span>
        <StatusChip status={result.status} />
        <span className="ll-match__when">{t(timing.key, timing.values)}</span>
        {result.prepare_now.shown && (
          <span className="ll-chip ll-chip--prepare" data-testid={`prepare-${result.opportunity_id}`}>
            <Flag aria-hidden="true" size={16} />
            {t('ui.prepare_now')}
          </span>
        )}
      </span>
      <ChevronRight className="ll-match__chevron" aria-hidden="true" size={22} />
    </button>
  );
}

export function MatchesScreen() {
  const { evaluation, pack, session, t } = useApp();
  const [showAll, setShowAll] = useState(false);
  const count = evaluation?.shown.length ?? 0;
  useSpeakOnShow('ui.matches_so_far', { count });

  if (!evaluation || !pack) return <Frame showBack>{null}</Frame>;
  const tally = session ? heardTally(session.state, evaluation.shown) : null;
  const resultFor = (id: string) => evaluation.results.find((result) => result.opportunity_id === id);
  const nameKey = (id: string) => pack.opportunities.find((o) => o.opportunity_id === id)?.name_key ?? `opp.${id}.name`;

  const cards = (ids: string[]) =>
    ids.map((id) => {
      const result = resultFor(id);
      return result ? <MatchCard key={id} result={result} nameKey={nameKey(id)} /> : null;
    });

  return (
    <Frame showBack>
      <div className="ll-ask">
        <h1 className="ll-prompt" data-testid="matches-title" data-count={count}>
          {t('ui.matches_so_far', { count })}
        </h1>
        <SpeakerButton itemKey="ui.matches_so_far" values={{ count }} testId="replay-prompt" large />
      </div>
      {tally && tally.answered > 0 && (
        <p className="ll-callout" data-testid="heard-tally" data-new={tally.new_to_you} data-answered={tally.answered}>
          <Info aria-hidden="true" size={18} />
          {t('ui.heard_tally', { count: tally.new_to_you })}
        </p>
      )}
      <div className="ll-list" data-testid="matches">
        {cards(evaluation.shown)}
      </div>
      {evaluation.see_all.length > 0 && !showAll && (
        <button type="button" className="ll-action ll-action--quiet" data-testid="see-all" onClick={() => setShowAll(true)}>
          {t('ui.see_all')}
        </button>
      )}
      {showAll && (
        <div className="ll-list" data-testid="see-all-list">
          {cards(evaluation.see_all)}
        </div>
      )}
    </Frame>
  );
}
