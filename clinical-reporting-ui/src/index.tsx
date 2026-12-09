import './lib/setup';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

import './styles/styles.css';
import 'antd/dist/reset.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5000, refetchOnWindowFocus: false },
  },
});

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ErrorBoundary>,
  );
}

// Tell the inline loading harness in index.html that the app booted, and
// cancel its load-timeout fallback screen.
window.__APP_LOADED__ = true;
if (window.__APP_LOAD_TIMEOUT__) {
  clearTimeout(window.__APP_LOAD_TIMEOUT__);
}
