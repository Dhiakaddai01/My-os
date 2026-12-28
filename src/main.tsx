import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { KernelErrorBoundary } from './components/KernelErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <KernelErrorBoundary>
      <App />
    </KernelErrorBoundary>
  </StrictMode>,
);
