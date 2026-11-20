// The Light Learning mark: a lamp on a deep-blue tile. It is our own drawing (docs/ASSETS.md).
import { Lightbulb } from 'lucide-react';

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span className="ll-logo__mark" aria-hidden="true" style={{ width: size, height: size }}>
      <Lightbulb size={Math.round(size * 0.6)} strokeWidth={2} />
    </span>
  );
}
