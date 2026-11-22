// One opportunity: what is missing, when, Prepare now, the pathway and the checklist
// (ENG-3, TIM-2, TIM-3, PTH-1, PTH-2, PTH-5, PTH-6; rows 5, 10, 11).
import { ArrowRight, Check, CircleQuestionMark, Clock, ExternalLink, FileText, Flag, type LucideIcon, MessageCircleQuestionMark, Pencil, TriangleAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import type { Gap, GapFixType, OpportunityResult, PrepareItem } from '../../core';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { whereLine, type OpportunityRecord } from '../state/content';
import { documentHeld, hasApplied, heardAnswer, markPathwayOpened, setApplied, setDocumentHeld, setHeard } from '../state/profile-state';
import { formatDate, formatParams, Frame, SpeakerButton, StatusChip, useOnline, useSpeakOnShow } from './common';
import { lastCycleLine, timingLine } from './MatchesScreen';
import { WhatIfPanel } from './WhatIf';

const FIX_ICON: Record<GapFixType, LucideIcon> = { document: FileText, action: ArrowRight, wait: Clock, exam: Pencil };

function SpokenRow({ itemKey, values, testId }: { itemKey: string; values?: Record<string, string | number>; testId: string }) {
  const { t } = useApp();
  return (
    <div className="ll-spoken" data-testid={testId}>
      <p>{t(itemKey, values)}</p>
      <SpeakerButton itemKey={itemKey} values={values} testId={`play-${testId}`} />
    </div>
  );
}

function GapRow({ gap, prefix = '' }: { gap: Gap; prefix?: string }) {
  const { t, bundle } = useApp();
  const values = formatParams(gap.params, bundle?.speechLang ?? 'en-IN');
  return (
    <li className="ll-gap" data-testid={`${prefix}gap-${gap.condition_id}`} data-fix-type={gap.fix_type}>
      <span className="ll-gap__type">
        {(() => {
          const Icon = FIX_ICON[gap.fix_type];
          return <Icon aria-hidden="true" size={20} />;
        })()}
        {t(`ui.fix_${gap.fix_type}`)}
      </span>
      <SpokenRow itemKey={gap.step_key} values={values} testId={`${prefix}step-${gap.condition_id}`} />
    </li>
  );
}

function PrepareRow({ item }: { item: PrepareItem }) {
  // The same gap also appears under "What is missing", so its test IDs differ here.
  if (item.kind === 'gap') return <GapRow gap={item} prefix="prepare-" />;
  if (item.kind === 'document') {
    return (
      <li data-testid={`prepare-doc-${item.document_id}`}>
        <SpokenRow itemKey={item.name_key} testId={`prepare-name-${item.document_id}`} />
        <SpokenRow itemKey={item.where_key} testId={`prepare-where-${item.document_id}`} />
      </li>
    );
  }
  return (
    <li data-testid={`prepare-step-${item.step_id}`}>
      <SpokenRow itemKey={item.text_key} testId={`prepare-text-${item.step_id}`} />
    </li>
  );
}

function TimingBlock({ result, record }: { result: OpportunityResult; record: OpportunityRecord }) {
  const { t, bundle } = useApp();
  const locale = bundle?.speechLang ?? 'en-IN';
  const { timing } = result;
  const line = timingLine(timing, locale);
  const last = lastCycleLine(timing, locale);
  const sourceId = timing.source ?? timing.last_cycle?.timing_id ?? null;
  const source = record.timing_rows.find((row) => row.timing_id === sourceId)?.source;
  return (
    <section className="ll-section" data-testid="timing" data-state={timing.state}>
      <h2>{t('ui.when')}</h2>
      <SpokenRow itemKey={line.key} values={line.values} testId="timing-line" />
      {last && <SpokenRow itemKey={last.key} values={last.values} testId="last-cycle" />}
      {timing.checked_on && <p className="ll-note">{t('ui.date_checked', { date: formatDate(timing.checked_on, locale) })}</p>}
      {source?.url && (
        <a className="ll-link" href={source.url} target="_blank" rel="noopener noreferrer" data-testid="timing-source">
          {t('ui.official_source')}
          <ExternalLink aria-hidden="true" size={16} />
        </a>
      )}
    </section>
  );
}

function Checklist({ record }: { record: OpportunityRecord }) {
  const { t, session, update } = useApp();
  if (!session) return null;
  return (
    <section className="ll-section" data-testid="documents">
      <h2>{t('ui.documents')}</h2>
      <ul className="ll-plain">
        {record.documents.map((document) => {
          const held = documentHeld(session.state, document.document_id);
          return (
            <li key={document.document_id} className="ll-doc">
              <button
                type="button"
                role="checkbox"
                aria-checked={held}
                aria-label={t(document.name_key)}
                className={`ll-tick${held ? ' is-on' : ''}`}
                data-testid={`doc-tick-${document.document_id}`}
                onClick={() => void update((state, now) => setDocumentHeld(state, document.document_id, !held, now))}
              >
                {held ? <Check aria-hidden="true" size={22} /> : null}
              </button>
              <div className="ll-doc__text">
                <SpokenRow itemKey={document.name_key} testId={`doc-name-${document.document_id}`} />
                <SpokenRow itemKey={document.where_key} testId={`doc-where-${document.document_id}`} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HandOff({ record }: { record: OpportunityRecord }) {
  const { t, bundle } = useApp();
  const online = useOnline();
  // CONTRACTS §4.4: show the language item; where_text_en is only the English source, used when no pack has the item.
  const { key: whereKey, hasItem } = whereLine(bundle, record);
  return (
    <section className="ll-section" data-testid="hand-off" data-mode={online ? 'online' : 'offline'}>
      <h2>{t('ui.where_to_go')}</h2>
      {hasItem ? (
        <div className="ll-spoken">
          <p data-testid="where-text">{t(whereKey)}</p>
          <SpeakerButton itemKey={whereKey} testId="play-where-text" />
        </div>
      ) : (
        <p data-testid="where-text">{record.where_text_en}</p>
      )}
      {online ? (
        <a className="ll-action ll-action--quiet" href={record.official_url} target="_blank" rel="noopener noreferrer" data-testid="open-portal">
          {t('ui.open_portal')}
          <ExternalLink aria-hidden="true" size={18} />
        </a>
      ) : (
        <SpokenRow itemKey="ui.show_teacher" testId="show-teacher" />
      )}
    </section>
  );
}

function HeardPrompt({ opportunityId }: { opportunityId: string }) {
  const { t, update } = useApp();
  useSpeakOnShow('ui.heard_of_this');
  const answer = (heard: boolean) => void update((state, now) => setHeard(state, opportunityId, heard, now));
  return (
    <section className="ll-section" data-testid="heard-prompt">
      <div className="ll-spoken">
        <h2>{t('ui.heard_of_this')}</h2>
        <SpeakerButton itemKey="ui.heard_of_this" testId="play-heard-prompt" />
      </div>
      <div className="ll-pair">
        <button type="button" className="ll-action ll-action--quiet" data-testid="heard-yes" onClick={() => answer(true)}>
          <Check aria-hidden="true" size={20} />
          {t('ui.heard_yes')}
        </button>
        <button type="button" className="ll-action ll-action--quiet" data-testid="heard-no" onClick={() => answer(false)}>
          <X aria-hidden="true" size={20} />
          {t('ui.heard_no')}
        </button>
      </div>
    </section>
  );
}

export function OpportunityScreen({ opportunityId }: { opportunityId: string }) {
  const { evaluation, pack, session, t, update, bundle } = useApp();
  const router = useRouter();
  const record = pack?.opportunities.find((candidate) => candidate.opportunity_id === opportunityId);
  const result = evaluation?.results.find((candidate) => candidate.opportunity_id === opportunityId);
  // A pack may have no explanation sentence for an opportunity yet; then the line is left out, never shown as a raw key.
  const hasExplanation = record !== undefined && bundle?.has(record.explanation_key) === true;
  useSpeakOnShow(hasExplanation && record ? record.explanation_key : null);

  const opened = session?.state.facts.pathway_opened;
  useEffect(() => {
    if (opened === false && record) void update((state, now) => markPathwayOpened(state, now));
  }, [opened, record, update]);

  if (!record || !result || !session) {
    return (
      <Frame showBack>
        <p className="ll-alert" role="alert">
          <TriangleAlert aria-hidden="true" size={20} />
          {t('ui.error_title')}
        </p>
      </Frame>
    );
  }

  const applied = hasApplied(session.state, opportunityId);
  const steps = [...record.pathway_steps].sort((a, b) => a.step_order - b.step_order);

  return (
    <Frame showBack>
      <div className="ll-head">
        <h1 className="ll-title" data-testid="opportunity-name">{t(record.name_key)}</h1>
        <StatusChip status={result.status} testId="opportunity-status" />
        {hasExplanation && <SpokenRow itemKey={record.explanation_key} testId="explanation" />}
      </div>
      {heardAnswer(session.state, opportunityId) === null && <HeardPrompt opportunityId={opportunityId} />}
      <div className="ll-pair">
        <button type="button" className="ll-action ll-action--quiet" data-testid="why" onClick={() => router.go(`/opportunity/${opportunityId}/why`)}>
          <CircleQuestionMark aria-hidden="true" size={20} />
          {t('ui.why')}
        </button>
        <button type="button" className="ll-action ll-action--quiet" data-testid="ask-about" onClick={() => router.go(`/ask/${opportunityId}`)}>
          <MessageCircleQuestionMark aria-hidden="true" size={20} />
          {t('ui.ask')}
        </button>
      </div>

      {result.gaps.length > 0 && (
        <section className="ll-section" data-testid="gaps">
          <h2>{t('ui.what_is_missing')}</h2>
          <ul className="ll-plain">
            {result.gaps.map((gap) => <GapRow key={gap.condition_id} gap={gap} />)}
          </ul>
        </section>
      )}

      <WhatIfPanel result={result} record={record} />

      <TimingBlock result={result} record={record} />

      {result.prepare_now.shown && (
        <section className="ll-section ll-section--prepare" data-testid="prepare-now">
          <h2><Flag aria-hidden="true" size={20} />{t('ui.prepare_now')}</h2>
          <ul className="ll-plain">
            {result.prepare_now.items.map((item, position) => <PrepareRow key={position} item={item} />)}
          </ul>
        </section>
      )}

      <Checklist record={record} />

      <section className="ll-section" data-testid="steps">
        <h2>{t('ui.steps')}</h2>
        <ol className="ll-steps">
          {steps.map((step) => (
            <li key={step.step_id}>
              <SpokenRow itemKey={step.text_key} testId={`step-text-${step.step_id}`} />
            </li>
          ))}
        </ol>
      </section>

      <HandOff record={record} />

      <button
        type="button"
        className={`ll-action${applied ? ' is-done' : ''}`}
        aria-pressed={applied}
        data-testid="i-applied"
        onClick={() => void update((state, now) => setApplied(state, opportunityId, !applied, now))}
      >
        {applied && <Check aria-hidden="true" size={20} />}
        {t('ui.i_applied')}
      </button>
    </Frame>
  );
}

export function WhyScreen({ opportunityId }: { opportunityId: string }) {
  const { evaluation, pack, t, bundle } = useApp();
  const record = pack?.opportunities.find((candidate) => candidate.opportunity_id === opportunityId);
  const result = evaluation?.results.find((candidate) => candidate.opportunity_id === opportunityId);
  const locale = bundle?.speechLang ?? 'en-IN';
  useSpeakOnShow('ui.why');
  if (!record || !result) return <Frame showBack>{null}</Frame>;

  return (
    <Frame showBack>
      <div className="ll-head">
        <h1 className="ll-title">{t('ui.why')}</h1>
        <p className="ll-lead">{t(record.name_key)}</p>
      </div>
      <ul className="ll-list ll-plain" data-testid="why-list">
        {result.conditions.map((condition) => {
          const source = record.conditions.find((c) => c.condition_id === condition.condition_id)?.source;
          const translationKey = `cond.${condition.condition_id}.unofficial_translation`;
          return (
            <li key={condition.condition_id} className="ll-why" data-testid={`why-${condition.condition_id}`} data-outcome={condition.outcome}>
              <span className={`ll-chip ll-chip--${condition.outcome === 'pass' ? 'good' : condition.outcome === 'fail' ? 'bad' : 'info'}`}>
                {condition.outcome === 'pass' ? <Check aria-hidden="true" size={18} /> : condition.outcome === 'fail' ? <X aria-hidden="true" size={18} /> : <CircleQuestionMark aria-hidden="true" size={18} />}
                {t(`ui.outcome_${condition.outcome}`)}
              </span>
              {source && (
                <>
                  <blockquote lang={source.quote_language} data-testid={`quote-${condition.condition_id}`}>{source.quote}</blockquote>
                  {bundle?.has(translationKey) && (
                    <p className="ll-note" data-testid={`translation-${condition.condition_id}`}>
                      {t('ui.unofficial_translation')}: {t(translationKey)}
                    </p>
                  )}
                  <a className="ll-link" href={source.url} target="_blank" rel="noopener noreferrer" data-testid={`source-${condition.condition_id}`}>
                    {t('ui.official_source')}
                    <ExternalLink aria-hidden="true" size={16} />
                  </a>
                  <p className="ll-note">{t('ui.date_checked', { date: formatDate(source.date_checked, locale) })}</p>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}
