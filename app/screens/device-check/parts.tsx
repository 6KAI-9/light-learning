import { Check as CheckIcon, Clock, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Answer } from './report';
import './device-check.css';

type Tone = 'good' | 'warn' | 'bad';

const TONE_ICON: Record<Tone, LucideIcon> = { good: CheckIcon, warn: Clock, bad: TriangleAlert };

export function Verdict({ tone, testId, children }: { tone: Tone; testId?: string; children: ReactNode }) {
  const Icon = TONE_ICON[tone];
  return (
    <p className={`ll-chip ll-chip--${tone === 'good' ? 'good' : tone === 'warn' ? 'near' : 'bad'}`} data-testid={testId} data-tone={tone}>
      <Icon aria-hidden="true" size={16} />
      {children}
    </p>
  );
}

export function Check({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ll-check__section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Row({ label, testId, children }: { label: string; testId: string; children: ReactNode }) {
  return (
    <div className="ll-check__row" data-testid={testId}>
      <h3>{label}</h3>
      {children}
    </div>
  );
}

export function HeardQuestion({
  question = 'Did you hear it?',
  value,
  onAnswer,
}: {
  question?: string;
  value: Answer;
  onAnswer: (answer: Answer) => void;
}) {
  return (
    <div className="ll-check__question" role="group" aria-label={question}>
      <span>{question}</span>
      {(['yes', 'no'] as const).map((answer) => (
        <button
          key={answer}
          className={`ll-action ${value === answer ? 'is-done' : 'll-action--quiet'}`}
          aria-pressed={value === answer}
          onClick={() => onAnswer(answer)}
        >
          {value === answer && <CheckIcon aria-hidden="true" size={18} />}
          {answer === 'yes' ? 'Yes' : 'No'}
        </button>
      ))}
    </div>
  );
}
