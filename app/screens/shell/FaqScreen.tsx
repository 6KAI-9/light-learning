// Help (AUTH-1 "Need help?"): short answers to what a student or teacher is most likely to ask on the first day.
// Phase C (NAV-3) grows this into the full FAQ; until then each answer is a plain sentence about how the app behaves today.
import { ChevronDown } from 'lucide-react';
import { useLabel } from './labels';
import { VoiceToggle } from './VoiceToggle';

const QUESTIONS: { q: string; a: string; question: string; answer: string }[] = [
  {
    q: 'ui.faq_offline_q',
    a: 'ui.faq_offline_a',
    question: 'Does it work without internet?',
    answer: 'Yes. After the first visit the app is saved on your phone, and your questions, matches and checklist all work offline.',
  },
  {
    q: 'ui.faq_pin_q',
    a: 'ui.faq_pin_a',
    question: 'What if I forget my PIN?',
    answer: 'Your profile cannot be recovered without your PIN, because it is locked on your phone. Later, a teacher will be able to help you restore it online.',
  },
  {
    q: 'ui.faq_share_q',
    a: 'ui.faq_share_a',
    question: 'Who can see my answers?',
    answer: 'Only you, unless you choose to share with your teacher. Your teacher never sees caste or income.',
  },
  {
    q: 'ui.faq_teacher_q',
    a: 'ui.faq_teacher_a',
    question: 'I am a teacher. How do I begin?',
    answer: 'Choose Teacher on the sign-up card, make your account while online, and share your class code with your students.',
  },
];

export function FaqScreen() {
  const label = useLabel();
  return (
    <main className="ll-screen" data-testid="app-shell">
      <div className="ll-toprow">
        <VoiceToggle />
      </div>
      <h1 className="ll-title">{label('ui.faq_title', 'Help')}</h1>
      <ul className="ll-rows ll-faq" data-testid="faq-list">
        {QUESTIONS.map((item) => (
          <li key={item.q}>
            <details>
              <summary>
                <span>{label(item.q, item.question)}</span>
                <ChevronDown aria-hidden="true" size={20} />
              </summary>
              <p>{label(item.a, item.answer)}</p>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
