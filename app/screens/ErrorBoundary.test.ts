import { describe, expect, test } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';
import { createErrorLog } from './state/error-log';

const log = () => createErrorLog(null, () => '2026-11-23T11:00:00+05:30');
const props = (resetKey: string, where = '/matches') => ({ log: log(), where, resetKey, fallback: () => null, children: null });

describe('error boundary (DEM-3)', () => {
  test('[row 28] a render failure switches to the recovery state', () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ failed: true });
  });
  test('[row 28] the failure is written to the local log with the place', () => {
    const p = props('/matches');
    new ErrorBoundary(p).componentDidCatch(new Error('boom'));
    expect(p.log.list()).toMatchObject([{ where: '/matches', message: 'Error: boom' }]);
  });
  test('[row 28] going to another screen clears the error; staying does not', () => {
    expect(ErrorBoundary.getDerivedStateFromProps(props('/home'), { failed: true, resetKey: '/matches' })).toEqual({ failed: false, resetKey: '/home' });
    expect(ErrorBoundary.getDerivedStateFromProps(props('/matches'), { failed: true, resetKey: '/matches' })).toBeNull();
  });
});
