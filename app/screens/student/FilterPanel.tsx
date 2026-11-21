// The filters (DISC-2): a search box and a Filters button above the list, then a panel with the stream, the region and six
// yes/no filters, and a chip for each one that is on. All of it only narrows the list; no status changes (ENG-2).
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useLabel } from '../shell/labels';
import { useApp } from '../state/AppContext';
import { STREAMS, TOGGLES, toggle, type DiscoverFilters, type Region, type ToggleFilter } from '../state/discover';

interface Props {
  filters: DiscoverFilters;
  own: Region;
  regions: { states: string[]; districts: string[] };
  onChange: (next: DiscoverFilters | ((current: DiscoverFilters) => DiscoverFilters)) => void;
}

const titleCase = (code: string) => code.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase());

export function SearchAndFilters({ filters, own, regions, onChange }: Props) {
  const label = useLabel();
  const { bundle } = useApp();
  const [open, setOpen] = useState(false);
  const panel = useId();
  const named = (key: string, code: string) => (bundle?.has(key) ? bundle.text(key) : titleCase(code));
  const stateName = (code: string) => named(`state.${code}.name`, code);
  const districtName = (code: string) => named(`district.${code}.name`, code);
  const activeCount = filters.toggles.length + (filters.stream !== 'any' ? 1 : 0) + (filters.state !== own.state ? 1 : 0) + (filters.district !== own.district ? 1 : 0);
  return (
    <div className="ll-discover__controls">
      <div className="ll-discover__bar">
        <label className="ll-search">
          <Search aria-hidden="true" size={20} />
          <input
            type="search"
            className="ll-input ll-search__input"
            aria-label={label('ui.disc_search', 'Search opportunities')}
            placeholder={label('ui.disc_search', 'Search opportunities')}
            value={filters.search}
            autoComplete="off"
            data-testid="discover-search"
            onChange={(event) => onChange((current) => ({ ...current, search: event.target.value }))}
          />
        </label>
        <button type="button" className="ll-action ll-action--quiet ll-discover__filters" aria-expanded={open} aria-controls={panel} data-testid="filters-button" onClick={() => setOpen((value) => !value)}>
          <SlidersHorizontal aria-hidden="true" size={18} />
          <span>{label('ui.disc_filters', 'Filters')}</span>
          {activeCount > 0 && (
            <span className="ll-discover__count" aria-hidden="true">
              {activeCount}
            </span>
          )}
          <ChevronDown aria-hidden="true" size={18} className={open ? 'll-flip' : undefined} />
        </button>
      </div>

      {open && (
        <div className="ll-card ll-discover__panel" id={panel}>
          <label className="ll-field">
            <span>{label('ui.disc_stream', 'Stream')}</span>
            <select className="ll-input ll-select" value={filters.stream} onChange={(event) => onChange((current) => ({ ...current, stream: event.target.value }))}>
              {STREAMS.map((stream) => (
                <option key={stream.id} value={stream.id}>
                  {label(stream.labelKey, stream.fallback)}
                </option>
              ))}
            </select>
          </label>
          {regions.states.length > 0 && (
            <label className="ll-field">
              <span>{label('ui.disc_state', 'State')}</span>
              <select className="ll-input ll-select" value={filters.state} onChange={(event) => onChange((current) => ({ ...current, state: event.target.value }))}>
                {regions.states.map((code) => (
                  <option key={code} value={code}>
                    {stateName(code)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="ll-field">
            <span>{label('ui.disc_district', 'District')}</span>
            <select className="ll-input ll-select" value={filters.district} onChange={(event) => onChange((current) => ({ ...current, district: event.target.value }))}>
              {regions.districts.map((code) => (
                <option key={code} value={code}>
                  {districtName(code)}
                </option>
              ))}
            </select>
          </label>
          <div className="ll-discover__toggles">
            {TOGGLES.map((item) => (
              <label className="ll-check-row" key={item.id}>
                <input type="checkbox" checked={filters.toggles.includes(item.id)} onChange={(event) => onChange((current) => toggle(current, item.id, event.target.checked))} />
                <span>{label(item.labelKey, item.fallback)}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <ActiveFilters filters={filters} own={own} onChange={onChange} stateName={stateName} districtName={districtName} />
    </div>
  );
}

function ActiveFilters({
  filters,
  own,
  onChange,
  stateName,
  districtName,
}: Pick<Props, 'filters' | 'own' | 'onChange'> & { stateName: (code: string) => string; districtName: (code: string) => string }) {
  const label = useLabel();
  const chips: { id: string; text: string; remove: (current: DiscoverFilters) => DiscoverFilters }[] = [
    ...filters.toggles.map((id: ToggleFilter) => {
      const item = TOGGLES.find((candidate) => candidate.id === id);
      return { id, text: label(item?.labelKey ?? '', item?.fallback ?? id), remove: (current: DiscoverFilters) => toggle(current, id, false) };
    }),
    ...(filters.stream !== 'any'
      ? [{ id: 'stream', text: label(STREAMS.find((s) => s.id === filters.stream)?.labelKey ?? '', titleCase(filters.stream)), remove: (current: DiscoverFilters) => ({ ...current, stream: 'any' }) }]
      : []),
    ...(filters.state !== own.state ? [{ id: 'state', text: stateName(filters.state), remove: (current: DiscoverFilters) => ({ ...current, state: own.state }) }] : []),
    ...(filters.district !== own.district ? [{ id: 'district', text: districtName(filters.district), remove: (current: DiscoverFilters) => ({ ...current, district: own.district }) }] : []),
  ];
  if (chips.length === 0) return null;
  return (
    <div className="ll-discover__active">
      <ul className="ll-chips" aria-label={label('ui.disc_active', 'Active filters')}>
        {chips.map((chip) => (
          <li className="ll-filter-chip" key={chip.id}>
            <span>{chip.text}</span>
            <button type="button" className="ll-filter-chip__remove" aria-label={label('ui.disc_remove', 'Remove filter {filter}', { filter: chip.text })} onClick={() => onChange(chip.remove)}>
              <X aria-hidden="true" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="ll-textbtn"
        onClick={() => onChange((current) => ({ ...current, toggles: [], stream: 'any', state: own.state, district: own.district }))}
      >
        {label('ui.disc_clear_all', 'Clear all')}
      </button>
    </div>
  );
}

