import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App } from './App';
import { connect, loadFamilyFrom, NotInvitedError, type Database } from './data/database';
import type { FamilySource } from './data/source';
import { FamilyContext, useLang } from './family';

type Props = { url: string; publicKey: string; google: boolean };

/** Shows the site to invited people, and a sign-in form to everyone else. */
export default function SignedInFamily({ url, publicKey, google }: Props) {
  const { t } = useLang();
  const [database] = useState(() => connect(url, publicKey));
  // undefined while the saved session is being read, null when there is none.
  const [visitor, setVisitor] = useState<{ id: string; email: string } | null>();
  const [family, setFamily] = useState<FamilySource>();
  const [problem, setProblem] = useState<'failed' | 'notInvited'>();
  const visitorId = visitor?.id;

  useEffect(() => {
    const { data } = database.auth.onAuthStateChange((_event, session) => {
      setVisitor(session ? { id: session.user.id, email: session.user.email ?? '' } : null);
    });
    return () => data.subscription.unsubscribe();
  }, [database]);

  const load = useCallback(() => {
    let current = true;
    setFamily(undefined);
    setProblem(undefined);
    if (visitorId) {
      loadFamilyFrom(database).then(
        (loaded) => current && setFamily(loaded),
        (error: unknown) => current && setProblem(error instanceof NotInvitedError ? 'notInvited' : 'failed'),
      );
    }
    return () => {
      current = false;
    };
  }, [database, visitorId]);
  useEffect(load, [load]);

  const signOut = () => void database.auth.signOut({ scope: 'local' });

  if (visitor === null) return <SignInForm database={database} google={google} />;
  if (visitor && family) {
    return (
      <FamilyContext value={{ ...family, signOut }}>
        <App />
      </FamilyContext>
    );
  }
  return (
    <main className="page sign-in">
      {!problem && <p role="status">{t('signIn.loading')}</p>}
      {problem === 'failed' && (
        <>
          <p className="problem" role="alert">{t('signIn.loadFailed')}</p>
          <button type="button" className="button" onClick={load}>{t('signIn.retry')}</button>
        </>
      )}
      {problem === 'notInvited' && (
        <>
          <p className="problem" role="alert">{t('signIn.notInvited', { email: visitor?.email })}</p>
          <p>{t('signIn.askAdmin')}</p>
        </>
      )}
      {problem && (
        <button type="button" className="button quiet" onClick={signOut}>{t('signIn.signOut')}</button>
      )}
    </main>
  );
}

function SignInForm({ database, google }: { database: Database; google: boolean }) {
  const { t, i18n, lang } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'wrong' | 'failed'>();
  const otherLang = lang === 'he' ? 'en' : 'he';

  useEffect(() => {
    document.title = t('signIn.title');
  }, [t]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(undefined);
    const { error } = await database.auth.signInWithPassword({ email: email.trim(), password });
    // On success the page changes by itself, through onAuthStateChange.
    if (error) setProblem(error.code === 'invalid_credentials' ? 'wrong' : 'failed');
    setBusy(false);
  }

  async function withGoogle() {
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await database.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) setProblem('failed');
  }

  return (
    <main className="page sign-in">
      <h1>{t('signIn.title')}</h1>
      <p>{t('signIn.about')}</p>
      <form onSubmit={(event) => void submit(event)}>
        <label>
          {t('signIn.email')}
          <input
            type="email"
            name="email"
            autoComplete="username"
            dir="ltr"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          {t('signIn.password')}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            dir="ltr"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {problem && <p className="problem" role="alert">{t(`signIn.${problem}`)}</p>}
        <button type="submit" className="button" disabled={busy}>{t('signIn.submit')}</button>
      </form>
      {google && (
        <button type="button" className="button quiet" onClick={() => void withGoogle()}>{t('signIn.google')}</button>
      )}
      <button type="button" className="language" lang={otherLang} onClick={() => void i18n.changeLanguage(otherLang)}>
        {t('otherLanguage')}
      </button>
    </main>
  );
}
