// The accessibility panel (A11Y-1). Every change applies at once and is announced.
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useLabel } from './labels';
import { TEXT_SIZES, useUiSettings, type A11ySettings } from './ui-settings';

type Flag = 'contrast' | 'reduceMotion' | 'simple' | 'readAloud';

export function A11yPanel({ onClose }: { onClose: () => void }) {
  const label = useLabel();
  const { a11y, setA11y } = useUiSettings();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const FLAGS: { key: Flag; name: string; hint: string }[] = [
    { key: 'contrast', name: label('ui.a11y_contrast', 'High contrast'), hint: label('ui.a11y_contrast_hint', 'Black and yellow, with strong edges.') },
    { key: 'reduceMotion', name: label('ui.a11y_motion', 'Reduce motion'), hint: label('ui.a11y_motion_hint', 'Turns off animation.') },
    { key: 'simple', name: label('ui.a11y_simple', 'Simple language'), hint: label('ui.a11y_simple_hint', 'Shorter, simpler wording where we have it.') },
    { key: 'readAloud', name: label('ui.a11y_read_aloud', 'Read everything aloud'), hint: label('ui.a11y_read_aloud_hint', 'Each screen speaks its prompt.') },
  ];

  const flip = (flag: Flag, name: string) => {
    const next = !a11y[flag];
    setA11y({ [flag]: next } as Partial<A11ySettings>, `${name}: ${next ? label('ui.a11y_on', 'on') : label('ui.a11y_off', 'off')}`);
  };

  return (
    <div className="ll-panel" role="dialog" aria-modal="false" aria-label={label('ui.a11y_title', 'Accessibility settings')} ref={panel} data-testid="a11y-panel">
      <div className="ll-panel__head">
        <h2 className="ll-panel__title">{label('ui.a11y_title', 'Accessibility settings')}</h2>
        <button type="button" className="ll-icon-button" aria-label={label('ui.a11y_close', 'Close')} onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      <div role="group" aria-labelledby="ll-textsize-label" className="ll-panel__group">
        <p id="ll-textsize-label" className="ll-panel__label">
          {label('ui.a11y_text_size', 'Text size')}
        </p>
        <div className="ll-segment">
          {TEXT_SIZES.map((size) => (
            <button
              type="button"
              key={size}
              className="ll-segment__option"
              aria-pressed={a11y.textSize === size}
              aria-label={`${label('ui.a11y_text_size', 'Text size')} ${size}%`}
              data-testid={`text-size-${size}`}
              onClick={() => setA11y({ textSize: size }, `${label('ui.a11y_text_size', 'Text size')} ${size}%`)}
            >
              {size}%
            </button>
          ))}
        </div>
      </div>
      <ul className="ll-panel__list">
        {FLAGS.map((flag) => (
          <li key={flag.key}>
            <button
              type="button"
              role="switch"
              className="ll-switch"
              aria-checked={a11y[flag.key]}
              aria-labelledby={`ll-a11y-${flag.key}-name`}
              aria-describedby={`ll-a11y-${flag.key}-hint`}
              data-testid={`a11y-${flag.key}`}
              onClick={() => flip(flag.key, flag.name)}
            >
              <span className="ll-switch__text">
                <span className="ll-switch__name" id={`ll-a11y-${flag.key}-name`}>{flag.name}</span>
                <span className="ll-switch__hint" id={`ll-a11y-${flag.key}-hint`}>{flag.hint}</span>
              </span>
              <span className="ll-switch__track" aria-hidden="true">
                <span className="ll-switch__thumb" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="ll-button" onClick={onClose}>
        {label('ui.a11y_done', 'Done')}
      </button>
    </div>
  );
}
