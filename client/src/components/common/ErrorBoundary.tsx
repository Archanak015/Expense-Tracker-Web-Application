import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../ui/Button';
import { recordFrontendError } from '../../utils/telemetry';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  override componentDidCatch(error: Error) {
    recordFrontendError('react_error_boundary', error.message || 'Component crash');
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
          <div className="mb-4 rounded-full bg-rose-100 p-4 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {this.state.message}
          </p>
          <Button
            className="mt-6"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.href = '/dashboard';
            }}
          >
            Reload Application
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
