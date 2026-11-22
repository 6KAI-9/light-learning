// Help and FAQ (AUTH-1 "Need help?", NAV-3): the pack's questions under seven headings. Tapping a question opens it and reads
// the whole answer aloud as one sentence from the pack (VOI-3); a button in the open question reads it again. A pack built
// before ADR-0042 has no FAQ file, so the four first-day answers the app ships with show instead.
import { ChevronDown, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useAppOptional } from '../state/AppContext';
import { groupFaq, usePackFaq, type PackFaqRow } from '../state/pack-extras';
import { useLabel } from './labels';
import { NavLink } from './NavLink';
import { VoiceToggle } from './VoiceToggle';

const FIRST_DAY: { q: string; a: string; question: string; answer: string }[] = [
  { q: 'ui.faq_offline_q', a: 'ui.faq_offline_a', question: 'Does it work without internet?', answer: 'Yes. After the first visit the app is saved on your phone, and your questions, matches and checklist all work offline.' },
  { q: 'ui.faq_pin_q', a: 'ui.faq_pin_a', question: 'What if I forget my PIN?', answer: 'Your profile cannot be recovered without your PIN, because it is locked on your phone. Later, a teacher will be able to help you restore it online.' },
  { q: 'ui.faq_share_q', a: 'ui.faq_share_a', question: 'Who can see my answers?', answer: 'Only you, unless you choose to share with your teacher. Your teacher never sees caste or income.' },
  { q: 'ui.faq_teacher_q', a: 'ui.faq_teacher_a', question: 'I am a teacher. How do I begin?', answer: 'Choose Teacher on the sign-up card, make your account while online, and share your class code with your students.' },
];

interface Entry {
  id: string;
  group: string | null;
  question: string;
  answer: string;
  /** The language item whose sentence is spoken; null when only English fallback text is shown. */
  answerKey: string | null;
}

function Question({ entry, testId, open, onToggle }: { entry: Entry; testId: string; open: boolean; onToggle: () => void }) {
  const app = useAppOptional();
  const label = useLabel();
  const hear = () => {
    if (entry.answerKey && app?.bundle?.has(entry.answerKey)) app.say(entry.answerKey);
  };
  return (
    <li>
      <details open={open} data-testid={testId} data-group={entry.group ?? undefined}>
        <summary
          onClick={(event) => {
            event.preventDefault();
            onToggle();
            if (!open) hear();
          }}
        >
          <span>{entry.question}</span>
          <ChevronDown aria-hidden="true" size={20} />
        </summary>
        <p>{entry.answer}</p>
        {entry.answerKey && (
          <button type="button" className="ll-textbtn ll-faq__hear" data-testid="hear-answer" onClick={hear}>
            <Volume2 aria-hidden="true" size={18} />
            {label('ui.faq_hear', 'Hear this answer')}
          </button>
        )}
      </details>
    </li>
  );
}

export function FaqScreen() {
  const label = useLabel();
  const app = useAppOptional();
  const rows = usePackFaq();
  const [openId, setOpenId] = useState<string | null>(null);
  const text = (key: string) => (app?.bundle?.has(key) ? app.t(key) : '');
  const entryOf = (row: PackFaqRow): Entry => ({ id: row.faq_id, group: row.group, question: text(row.question_key), answer: text(row.answer_key), answerKey: row.answer_key });
  const grouped = groupFaq(rows ?? []);
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));
  return (
    <main className="ll-screen" data-testid="app-shell">
      <div className="ll-toprow">
        <VoiceToggle />
      </div>
      <h1 className="ll-title">{label('ui.faq_title', 'Help')}</h1>
      {grouped.length > 0 ? (
        grouped.map((section) => (
          <section key={section.group} className="ll-faq-group">
            <h2 className="ll-faq-group__title">{label(`ui.faq_group_${section.group}`, section.group.replace(/_/g, ' '))}</h2>
            <ul className="ll-rows ll-faq">
              {section.rows.map((row) => {
                const entry = entryOf(row);
                return <Question key={entry.id} entry={entry} testId={`faq-${entry.id}`} open={openId === entry.id} onToggle={() => toggle(entry.id)} />;
              })}
            </ul>
          </section>
        ))
      ) : rows === null ? null : (
        <ul className="ll-rows ll-faq" data-testid="help-list">
          {FIRST_DAY.map((item) => {
            const entry: Entry = { id: item.q, group: null, question: label(item.q, item.question), answer: label(item.a, item.answer), answerKey: item.a };
            return <Question key={item.q} entry={entry} testId={`help-${item.q}`} open={openId === item.q} onToggle={() => toggle(item.q)} />;
          })}
        </ul>
      )}
      <p className="ll-faq__more">
        <NavLink to="/how-we-decide" className="ll-textbtn" testId="how-link">
          {label('ui.footer_how', 'How we decide')}
        </NavLink>
      </p>
    </main>
  );
}
