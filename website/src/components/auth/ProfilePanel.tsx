import { useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import type { ProgressData } from '../../lib/progress';
import {
  clearLocalProgress,
  getProgressData,
  hasLocalProgress,
  syncLocalProgress,
} from '../../lib/progress';
import { appPath, getSupabaseClient } from '../../lib/supabase';
import './auth.css';

export interface PublishedConcept {
  id: string;
  title: string;
  category: string;
  href: string;
}

interface Learner {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export default function ProfilePanel({ concepts }: { concepts: PublishedConcept[] }) {
  const [learner, setLearner] = useState<Learner | null>(null);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [name, setName] = useState('');
  const [localPending, setLocalPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const client = getSupabaseClient();

  async function load() {
    if (!client) {
      setLoading(false);
      return;
    }
    try {
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError && authError.name !== 'AuthSessionMissingError') throw authError;
      if (!authData.user) {
        setLoading(false);
        return;
      }
      const { data: profile, error: profileError } = await client
        .from('profiles').select('display_name, created_at').eq('id', authData.user.id).single();
      if (profileError) throw profileError;
      setLearner({
        id: authData.user.id,
        email: authData.user.email ?? '',
        displayName: profile.display_name,
        createdAt: profile.created_at,
      });
      setName(profile.display_name);
      setProgress(await getProgressData());
      setLocalPending(hasLocalProgress());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const completedCount = useMemo(
    () => concepts.filter((concept) => Boolean(progress?.completed[concept.id])).length,
    [concepts, progress],
  );
  const categoryProgress = useMemo(() => {
    const categories = new Map<string, { completed: number; total: number }>();
    for (const concept of concepts) {
      const item = categories.get(concept.category) ?? { completed: 0, total: 0 };
      item.total += 1;
      if (progress?.completed[concept.id]) item.completed += 1;
      categories.set(concept.category, item);
    }
    return [...categories];
  }, [concepts, progress]);
  const lastConcept = concepts.find((concept) => concept.id === progress?.lastVisited?.conceptId);
  const savedConcepts = concepts.filter((concept) => Boolean(progress?.bookmarks[concept.id]));

  async function saveName(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !learner) return;
    const cleaned = name.trim();
    if (cleaned.length < 1 || cleaned.length > 80) {
      setError('Enter a name between 1 and 80 characters.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await client.from('profiles')
        .update({ display_name: cleaned }).eq('id', learner.id);
      if (updateError) throw updateError;
      setLearner({ ...learner, displayName: cleaned });
      setMessage('Name updated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update your name.');
    } finally {
      setBusy(false);
    }
  }

  async function sync() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await syncLocalProgress();
      setProgress(await getProgressData());
      setLocalPending(false);
      setMessage('Progress from this device has been added to your account.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sync progress.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!client) return;
    setBusy(true);
    const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
    if (signOutError) {
      setError(signOutError.message);
      setBusy(false);
      return;
    }
    window.location.assign(appPath(''));
  }

  async function deleteAccount() {
    if (!client || !learner) return;
    const confirmed = window.confirm(
      'Permanently delete your account and all synced progress? This cannot be undone.',
    );
    if (!confirmed) return;
    setBusy(true);
    setError('');
    const { error: deletionError } = await client.rpc('delete_my_account');
    if (deletionError) {
      setError(deletionError.message);
      setBusy(false);
      return;
    }
    // Auth deletion invalidates refresh tokens. Local sign-out clears browser
    // storage first even if the server can no longer revoke that token.
    await client.auth.signOut({ scope: 'local' });
    clearLocalProgress();
    window.location.assign(appPath(''));
  }

  if (loading) return <p className="account-loading" role="status">Loading your profile…</p>;
  if (!client) {
    return <p className="account-message account-message--error">Account sync is not configured yet.</p>;
  }
  if (!learner) {
    return (
      <div className="account-card">
        <h1>Your learning profile</h1>
        <p className="account-description">Sign in to see synced progress and bookmarks.</p>
        <a className="account-primary-button account-button-link" href={appPath('sign-in/')}>Sign in</a>
      </div>
    );
  }

  return (
    <section className="profile-panel" aria-labelledby="profile-title">
      <div className="account-eyebrow">PROJECT.PYTHON / PROFILE</div>
      <div className="profile-heading">
        <div>
          <h1 id="profile-title">{learner.displayName}</h1>
          <p>{learner.email}</p>
        </div>
        <button type="button" className="account-secondary-button" disabled={busy} onClick={() => void signOut()}>
          Sign out
        </button>
      </div>

      {error && <p className="account-message account-message--error" role="alert">{error}</p>}
      {message && <p className="account-message account-message--success" role="status">{message}</p>}

      {localPending && (
        <div className="profile-sync">
          <div>
            <strong>Progress on this device</strong>
            <p>Merge local completions, bookmarks and your last visit into this account.</p>
          </div>
          <button type="button" className="account-secondary-button" disabled={busy} onClick={() => void sync()}>
            {busy ? 'Syncing…' : 'Sync progress'}
          </button>
        </div>
      )}

      <div className="profile-overview" aria-label="Learning progress">
        <div><strong>{completedCount}</strong><span>Completed concepts</span></div>
        <div><strong>{concepts.length}</strong><span>Published concepts</span></div>
        <div><strong>{savedConcepts.length}</strong><span>Bookmarks</span></div>
      </div>

      {lastConcept && (
        <div className="profile-resume">
          <span>CONTINUE LEARNING</span>
          <a href={lastConcept.href}>{lastConcept.title} <span aria-hidden="true">→</span></a>
        </div>
      )}

      <div className="profile-section">
        <h2>By category</h2>
        {categoryProgress.length ? (
          <ul className="profile-categories">
            {categoryProgress.map(([category, counts]) => (
              <li key={category}>
                <span>{category}</span>
                <span>{counts.completed} / {counts.total}</span>
                <progress value={counts.completed} max={counts.total} aria-label={`${category} completion`} />
              </li>
            ))}
          </ul>
        ) : <p className="account-description">Published concepts will appear here.</p>}
      </div>

      <div className="profile-section">
        <h2>Bookmarks</h2>
        {savedConcepts.length ? (
          <ul className="profile-bookmarks">
            {savedConcepts.map((concept) => <li key={concept.id}><a href={concept.href}>{concept.title}</a></li>)}
          </ul>
        ) : <p className="account-description">No bookmarks yet.</p>}
      </div>

      <div className="profile-section profile-settings">
        <h2>Account</h2>
        <form onSubmit={saveName} className="profile-name-form">
          <label htmlFor="profile-name">Name</label>
          <input id="profile-name" autoComplete="name" value={name} maxLength={80}
            onChange={(event) => setName(event.target.value)} />
          <button type="submit" className="account-secondary-button" disabled={busy || name.trim() === learner.displayName}>
            Save name
          </button>
        </form>
        <p className="account-privacy">Joined {new Date(learner.createdAt).toLocaleDateString()}.
          Your account stores your name, email, completions, bookmarks and recent concept visits.
          Visit data is kept for 90 days. Editor code and output stay in your browser.
        </p>
        <button type="button" className="account-danger-button" disabled={busy} onClick={() => void deleteAccount()}>
          Delete account and synced data
        </button>
      </div>
    </section>
  );
}
