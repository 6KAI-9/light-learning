// The category tabs of Discover (DISC-1): "For you" and the seven categories, each with its counts by status.
// A category with nothing verified in the pack keeps its tab, so a student sees the gap rather than a missing tab.
import type { KeyboardEvent } from 'react';
import { useLabel } from '../shell/labels';
import { CATEGORIES, type Category, type CategoryId, type TabCounts } from '../state/discover';

export function DiscoverTabs({ active, counts, onChange }: { active: CategoryId; counts: Record<CategoryId, TabCounts>; onChange: (id: CategoryId) => void }) {
  const label = useLabel();
  const move = (event: KeyboardEvent, from: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const next = CATEGORIES[(from + step + CATEGORIES.length) % CATEGORIES.length] as Category;
    onChange(next.id);
    document.getElementById(`ll-cat-${next.id}`)?.focus();
  };
  return (
    <div className="ll-cats" role="tablist" aria-label={label('ui.cat_label', 'Opportunity types')}>
      {CATEGORIES.map((category, position) => {
        const tally = counts[category.id];
        return (
          <button
            type="button"
            role="tab"
            key={category.id}
            id={`ll-cat-${category.id}`}
            className="ll-cat"
            aria-selected={active === category.id}
            aria-controls="ll-cat-panel"
            tabIndex={active === category.id ? 0 : -1}
            data-eligible={tally.eligible}
            data-near={tally.near}
            data-need-info={tally.need_info}
            data-testid={`cat-${category.id}`}
            onClick={() => onChange(category.id)}
            onKeyDown={(event) => move(event, position)}
          >
            <span className="ll-cat__name">{label(category.labelKey, category.fallback)}</span>{' '}
            <span className="ll-cat__counts">
              {label('ui.disc_tab_counts', '{eligible} eligible, {near} near, {need_info} need info', { eligible: tally.eligible, near: tally.near, need_info: tally.need_info })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
