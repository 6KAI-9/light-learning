// What the app keeps and what leaves the phone (ADR-0005, SYN-2, AI-2). Plain sentences, each one a rule the code enforces.
import { Shield } from 'lucide-react';
import { useLabel } from './labels';
import { useReadAloud } from './read-aloud';

const POINTS: { key: string; text: string }[] = [
  { key: 'ui.privacy_1', text: 'Your answers stay on this phone, locked with your PIN.' },
  { key: 'ui.privacy_2', text: 'Answers about caste category, income, disability or religion, and any photo, leave your phone only if you say yes. If you are under 18, your parent must say yes too.' },
  { key: 'ui.privacy_3', text: 'If you join a class, your teacher by default sees only your first name, your class, how far you have got, how many matches you have and how many applications you sent, and whether you seem stuck. Your teacher does not see caste or income.' },
  { key: 'ui.privacy_4', text: 'When you ask a question, only the question is sent, never your profile.' },
  { key: 'ui.privacy_5', text: 'We never ask for an Aadhaar number, a bank account number or your full address.' },
];

export function PrivacyScreen() {
  const label = useLabel();
  useReadAloud([{ key: 'ui.privacy_title' }, ...POINTS.map((point) => ({ key: point.key }))]);
  return (
    <main className="ll-screen" data-testid="app-shell">
      <h1 className="ll-title">
        <Shield aria-hidden="true" size={28} /> {label('ui.privacy_title', 'How we look after your information')}
      </h1>
      <ul className="ll-plain" data-testid="privacy-points">
        {POINTS.map((point) => (
          <li key={point.key}>{label(point.key, point.text)}</li>
        ))}
      </ul>
    </main>
  );
}
