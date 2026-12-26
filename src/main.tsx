import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadFamily } from './data/source';
import { FamilyContext } from './family';
import './i18n';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FamilyContext value={loadFamily()}>
      <App />
    </FamilyContext>
  </StrictMode>,
);
