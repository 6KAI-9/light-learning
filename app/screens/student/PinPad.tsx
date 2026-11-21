// The 4-digit PIN pad (PRO-1): big keys, dots for what was typed, no number shown.
import { Delete } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../state/AppContext';

export const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
export function PinPad({ busy, onComplete }: { busy: boolean; onComplete: (pin: string) => void }) {
  const { t } = useApp();
  const [pin, setPin] = useState('');

  const press = (digit: string) => {
    if (busy) return;
    const next = pin + digit;
    if (next.length < PIN_LENGTH) {
      setPin(next);
      return;
    }
    setPin('');
    onComplete(next);
  };

  return (
    <div className="ll-pin">
      <div className="ll-pin__dots" role="img" aria-label={`${pin.length} / ${PIN_LENGTH}`} data-testid="pin-dots" data-length={pin.length}>
        {Array.from({ length: PIN_LENGTH }, (_, position) => (
          <span key={position} className={position < pin.length ? 'is-filled' : ''} />
        ))}
      </div>
      <div className="ll-pin__keys">
        {KEYS.map((digit) => (
          <button type="button" key={digit} disabled={busy} data-testid={`pin-key-${digit}`} onClick={() => press(digit)}>
            {digit}
          </button>
        ))}
        <button type="button" disabled={busy || pin.length === 0} aria-label={t('ui.back')} data-testid="pin-erase" onClick={() => setPin(pin.slice(0, -1))}>
          <Delete aria-hidden="true" />
        </button>
        <button type="button" disabled={busy} data-testid="pin-key-0" onClick={() => press('0')}>
          0
        </button>
      </div>
    </div>
  );
}

