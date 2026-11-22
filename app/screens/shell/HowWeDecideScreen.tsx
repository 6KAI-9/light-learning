// "How we decide" (NAV-4, row 65): plain words on where the rules come from, a real rule word for word, how every rule is checked,
// what the status words mean, what the AI does and does not do, and what stays on the phone. It works offline: the example rule
// is read from the pack on the phone. The example's words are the pack's own quote, never translated or reworded (ENG-5).
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useAppOptional } from '../state/AppContext';
import { pickExampleRule } from '../state/how-we-decide';
import { formatDate } from '../student/common';
import { useLabel } from './labels';
import { useReadAloud } from './read-aloud';
import { VoiceToggle } from './VoiceToggle';

export function HowWeDecideScreen() {
  const label = useLabel();
  const app = useAppOptional();
  const example = useMemo(() => pickExampleRule(app?.pack ?? null), [app?.pack]);
  const locale = app?.bundle?.speechLang ?? 'en-IN';
  const name = example && app?.bundle?.has(example.name_key) ? app.t(example.name_key) : null;
  useReadAloud(
    ['ui.hd_title', 'ui.hd_sources_text', 'ui.hd_example_intro', 'ui.hd_verify_text', 'ui.hd_near_text', 'ui.hd_need_info_text', 'ui.hd_ai_text', 'ui.hd_phone_text'].map((key) => ({ key })),
  );
  return (
    <main className="ll-screen ll-how" data-testid="app-shell">
      <div className="ll-toprow">
        <VoiceToggle />
      </div>
      <div className="ll-head">
        <span className="ll-badge-icon ll-badge-icon--large">
          <ShieldCheck aria-hidden="true" size={26} />
        </span>
        <h1 className="ll-title">{label('ui.hd_title', 'How we decide')}</h1>
      </div>

      <section className="ll-card ll-how__section" data-testid="how-sources">
        <h2>{label('ui.hd_sources_title', 'Where the rules come from')}</h2>
        <p>{label('ui.hd_sources_text', 'Every rule comes from an official page. We keep the official words and the link, and we never change them.')}</p>
      </section>

      <section className="ll-card ll-how__section" data-testid="how-example-section">
        <h2>{label('ui.hd_example_title', 'One rule, word for word')}</h2>
        <p>{label('ui.hd_example_intro', 'This rule is copied from the official page:')}</p>
        {example && (
          <figure className="ll-how__example" data-testid="how-example" data-opportunity={example.opportunity_id} data-condition={example.condition_id}>
            {name && <figcaption>{name}</figcaption>}
            <blockquote lang={example.quote_language} data-testid="how-quote">
              {example.quote}
            </blockquote>
            {example.date_checked && <p className="ll-note">{label('ui.date_checked', 'Checked on {date}.', { date: formatDate(example.date_checked, locale) })}</p>}
            <a className="ll-link" href={example.url} target="_blank" rel="noopener noreferrer" data-testid="how-source">
              {label('ui.official_source', 'Official source')}
              <ExternalLink aria-hidden="true" size={16} />
            </a>
          </figure>
        )}
      </section>

      <section className="ll-card ll-how__section" data-testid="how-verify">
        <h2>{label('ui.hd_verify_title', 'Two people check every rule')}</h2>
        <p>{label('ui.hd_verify_text', 'Two different people read each rule against its official page before it reaches this phone. A rule with only one check is left out.')}</p>
      </section>

      <section className="ll-card ll-how__section" data-testid="how-words">
        <h2>{label('ui.hd_words_title', 'What the words mean')}</h2>
        <p data-testid="how-near">{label('ui.hd_near_text', 'You are close means you are missing one or two things, and we tell you which.')}</p>
        <p data-testid="how-need-info">{label('ui.hd_need_info_text', 'We need to know more means an answer is missing, so we cannot say yes or no yet.')}</p>
      </section>

      <section className="ll-card ll-how__section" data-testid="how-ai">
        <h2>{label('ui.hd_ai_title', 'What the AI does')}</h2>
        <p>{label('ui.hd_ai_text', 'The rules decide. The AI only explains in simple words, and it never decides who can apply.')}</p>
      </section>

      <section className="ll-card ll-how__section" data-testid="how-phone">
        <h2>{label('ui.hd_phone_title', 'What stays on your phone')}</h2>
        <p>{label('ui.hd_phone_text', 'Your answers stay on this phone, locked with your PIN. Private details leave only if you say yes.')}</p>
      </section>
    </main>
  );
}
