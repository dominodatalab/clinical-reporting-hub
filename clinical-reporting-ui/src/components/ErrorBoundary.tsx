import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { color } from '../theme';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Catches render-time errors anywhere in the tree and shows a recoverable
 * fallback instead of a blank white screen. Data-fetch errors are handled by
 * React Query; this is the last resort for unexpected render exceptions.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  /** Flip into the fallback state when a descendant throws during render. */
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  /** Log the error and component stack for debugging. */
  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: color.bgInset,
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 440,
            width: '100%',
            background: '#fff',
            border: '1px solid #E0E0E0',
            borderRadius: 10,
            padding: '32px 28px',
            textAlign: 'center',
            boxShadow: '0 4px 24px rgba(42, 46, 56, 0.08)',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 600, color: '#2E2E38', marginBottom: 8 }}>
            Something went wrong
          </div>
          <div style={{ fontSize: 13, color: '#65657B', lineHeight: 1.5, marginBottom: 20 }}>
            The Clinical Reporting Hub hit an unexpected error and couldn't render this view.
          </div>
          {this.state.error && this.state.error.message ? (
            <pre
              style={{
                fontSize: 12,
                color: color.textDanger,
                background: color.bgDanger,
                border: `1px solid ${color.borderDanger}`,
                borderRadius: 6,
                padding: '10px 12px',
                textAlign: 'left',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                margin: '0 0 20px',
                maxHeight: 160,
                overflow: 'auto',
              }}
            >
              {this.state.error.message}
            </pre>
          ) : null}
          <button
            onClick={function () { window.location.reload(); }}
            style={{
              background: '#543FDE',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              padding: '9px 20px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
