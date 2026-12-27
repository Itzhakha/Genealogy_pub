import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadFamily } from './data/source';
import { EditableFamily } from './EditableFamily';
import './i18n';
import './styles.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const google = import.meta.env.VITE_GOOGLE_SIGN_IN === 'on';

// Loaded only when a database is set up, so the demo does not carry its code.
const SignedInFamily = import.meta.env.VITE_SUPABASE_URL ? lazy(() => import('./SignedInFamily')) : undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {SignedInFamily && url && publicKey ? (
      <Suspense>
        <SignedInFamily url={url} publicKey={publicKey} google={google} />
      </Suspense>
    ) : (
      <EditableFamily source={loadFamily()}>
        <App />
      </EditableFamily>
    )}
  </StrictMode>,
);
