// A screen that fails shows a way back, never a blank page (DEM-3, row 28). The failure is written to the
// local error log. Answers are saved after every answer, so nothing the student did is lost.
import { Component, type ReactNode } from 'react';
import type { ErrorLog } from './state/error-log';

interface Props {
  log: ErrorLog;
  /** The place, without IDs, for the log. */
  where: string;
  /** A new value clears the error, for example when the student goes to another screen. */
  resetKey: string;
  fallback: (reset: () => void) => ReactNode;
  children: ReactNode;
}

interface State {
  failed: boolean;
  resetKey: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { failed: false, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error: unknown): void {
    this.props.log.record(error, this.props.where);
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
  }
}
