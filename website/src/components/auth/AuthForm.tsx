import { useEffect, useState, type SyntheticEvent } from 'react';
import { appPath, authRedirectUrl, getSupabaseClient } from '../../lib/supabase';
import './auth.css';

export type AuthMode = 'sign-up' | 'sign-in' | 'recover' | 'reset';

const headings: Record<AuthMode, { title: string; description: string; action: string }> = {
  'sign-up': {
    title: 'Create your account',
    description: 'Sync your learning progress across devices.',
    action: 'Create account',
  },
  'sign-in': {
    title: 'Sign in',
    description: 'Continue where you left off.',
    action: 'Sign in',
  },
  recover: {
    title: 'Recover your account',
    description: 'We will email you a password reset link.',
    action: 'Send recovery link',
  },
  reset: {
    title: 'Set a new password',
    description: 'Choose a password for your account.',
    action: 'Update password',
  },
};

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const copy = headings[mode];
  const needsEmail = mode !== 'reset';
  const needsPassword = mode !== 'recover';

  useEffect(() => {
    const client = getSupabaseClient();
    setConfigured(Boolean(client));
    if (mode === 'sign-in' && client) {
      void client.auth.getSession().then(({ data }) => {
        if (data.session) window.location.replace(appPath('profile/'));
      });
    }
  }, [mode]);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    const client = getSupabaseClient();
    if (!client) {
      setError('Account sync is not configured yet. Public lessons and the Python editor remain available.');
      return;
    }
    if (mode === 'sign-up' && (name.trim().length < 1 || name.trim().length > 80)) {
      setError('Enter a name between 1 and 80 characters.');
      return;
    }
    if (needsEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (needsPassword && password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'sign-up') {
        const { error: authError } = await client.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { name: name.trim() },
            emailRedirectTo: authRedirectUrl('sign-in/'),
          },
        });
        if (authError) throw authError;
        setSuccess('Check your email for a verification link, then sign in.');
        setPassword('');
      } else if (mode === 'sign-in') {
        const { error: authError } = await client.auth.signInWithPassword({
          email: email.trim().toLowerCase(), password,
        });
        if (authError) throw authError;
        window.location.assign(appPath('profile/'));
      } else if (mode === 'recover') {
        const { error: authError } = await client.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          { redirectTo: authRedirectUrl('reset-password/') },
        );
        if (authError) throw authError;
        setSuccess('If the address belongs to an account, a recovery link is on its way.');
      } else {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) {
          throw new Error('Open the recovery link from your email before setting a new password.');
        }
        const { error: authError } = await client.auth.updateUser({ password });
        if (authError) throw authError;
        setSuccess('Password updated. You can continue to your profile.');
        setPassword('');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-card" aria-labelledby="account-title">
      <div className="account-eyebrow">PROJECT.PYTHON / ACCOUNT</div>
      <h1 id="account-title">{copy.title}</h1>
      <p className="account-description">{copy.description}</p>

      {configured === false && (
        <p className="account-message account-message--error" role="status">
          Account sync is not configured yet. Public learning content is available without an account.
        </p>
      )}

      <form className="account-form" onSubmit={submit} noValidate>
        {mode === 'sign-up' && (
          <label>
            <span>Name</span>
            <input
              autoComplete="name"
              maxLength={80}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        {needsEmail && (
          <label>
            <span>Email address</span>
            <input
              autoComplete="email"
              inputMode="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        )}
        {needsPassword && (
          <div className="account-password-control">
            <label htmlFor="account-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
            <span className="account-password-field">
              <input
                id="account-password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                minLength={8}
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                className="account-password-toggle"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </div>
        )}

        {error && <p className="account-message account-message--error" role="alert">{error}</p>}
        {success && <p className="account-message account-message--success" role="status">{success}</p>}

        <button className="account-primary-button" type="submit" disabled={busy || configured === false}>
          {busy ? 'Working…' : copy.action}
        </button>
      </form>

      {mode === 'sign-up' && (
        <>
          <p className="account-switch">Already have an account? <a href={appPath('sign-in/')}>Sign in</a></p>
          <p className="account-privacy">
            Your name, email and synced progress are stored for your account. Code you write stays
            in your browser. You can delete your account and its progress from your profile.
          </p>
        </>
      )}
      {mode === 'sign-in' && (
        <div className="account-links">
          <a href={appPath('forgot-password/')}>Forgot password?</a>
          <span>New here? <a href={appPath('sign-up/')}>Create an account</a></span>
        </div>
      )}
      {mode === 'recover' && <p className="account-switch"><a href={appPath('sign-in/')}>Back to sign in</a></p>}
      {mode === 'reset' && success && <p className="account-switch"><a href={appPath('profile/')}>Open profile</a></p>}
    </section>
  );
}
