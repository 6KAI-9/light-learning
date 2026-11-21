// Matches, in the engine's order (ENG-6, TIM-1). Not eligible stays behind "See all".
import { ChevronRight, Flag, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { OpportunityResult, Timing } from '../../core';
import type { SlotValues } from '../../providers/language';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { useLabel } from '../shell/labels';
import { CATEGORIES, inCategory, resultMap, tabCounts, visibleIds, type CategoryId, type TabCounts } from '../state/discover';
import { heardTally } from '../state/profile-state';
import { DiscoverTabs } from './DiscoverTabs';
import { useDiscoverData } from './discover-hooks';
import { SearchAndFilters } from './FilterPanel';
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
  const label = useLabel();
  const [showAll, setShowAll] = useState(false);
  const [category, setCategory] = useState<CategoryId>('for_you');
  const { own, records, context, regions, filters, change } = useDiscoverData();
  const count = evaluation?.shown.length ?? 0;
  useSpeakOnShow('ui.matches_so_far', { count });

  const results = useMemo(() => (evaluation ? resultMap(evaluation) : new Map<string, OpportunityResult>()), [evaluation]);
  const counts = useMemo(() => {
    const shown = (evaluation?.shown ?? []).flatMap((id) => results.get(id) ?? []);
    return Object.fromEntries(CATEGORIES.map((item) => [item.id, tabCounts(item, shown, records)])) as Record<CategoryId, TabCounts>;
  }, [evaluation, records, results]);
  const active = CATEGORIES.find((item) => item.id === category) ?? CATEGORIES[0]!;
  const shownIds = useMemo(() => visibleIds(evaluation?.shown ?? [], active, filters, results, context), [active, context, evaluation, filters, results]);
  const seeAllIds = useMemo(() => visibleIds(evaluation?.see_all ?? [], active, filters, results, context), [active, context, evaluation, filters, results]);

  if (!evaluation || !pack) return <Frame showBack>{null}</Frame>;
  const tally = session ? heardTally(session.state, evaluation.shown) : null;
  const nameKey = (id: string) => pack.opportunities.find((o) => o.opportunity_id === id)?.name_key ?? `opp.${id}.name`;
  const cards = (ids: string[]) =>
    ids.map((id) => {
      const result = results.get(id);
      return result ? <MatchCard key={id} result={result} nameKey={nameKey(id)} /> : null;
    });
  // "Nothing verified" is only for a category the pack has no opportunity of at all; one with items all hidden is a plain empty list.
  const packHasAny = pack.opportunities.some((record) => inCategory(active, record));
  const empty = shownIds.length === 0;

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
      <SearchAndFilters filters={filters} own={own} regions={regions} onChange={change} />
      <DiscoverTabs active={category} counts={counts} onChange={setCategory} />
      <div role="tabpanel" id="ll-cat-panel" aria-labelledby={`ll-cat-${active.id}`} className="ll-cat-panel">
        <div className="ll-list" data-testid="matches">
          {cards(shownIds)}
        </div>
        {empty && (
          <p className="ll-note" data-testid="discover-empty">
            {!packHasAny ? label('ui.disc_nothing_verified', 'Nothing verified here yet') : label('ui.disc_no_results', 'No opportunity fits these filters.')}
          </p>
        )}
        {seeAllIds.length > 0 && !showAll && (
          <button type="button" className="ll-action ll-action--quiet" data-testid="see-all" onClick={() => setShowAll(true)}>
            {t('ui.see_all')}
          </button>
        )}
        {showAll && seeAllIds.length > 0 && (
          <div className="ll-list" data-testid="see-all-list">
            {cards(seeAllIds)}
          </div>
        )}
      </div>
    </Frame>
  );
}
