import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import HubShell from './hub/HubShell.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <HubShell />
    </ErrorBoundary>
  </StrictMode>
);
