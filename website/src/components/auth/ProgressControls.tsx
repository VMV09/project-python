import { useEffect, useState } from 'react';
import {
  getProgressData,
  recordConceptVisit,
  setConceptBookmarked,
  setConceptCompleted,
  subscribeToProgress,
} from '../../lib/progress';
import './auth.css';

export default function ProgressControls({ conceptId }: { conceptId: string }) {
  const [completed, setCompleted] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const data = await getProgressData();
        if (active) {
          setCompleted(Boolean(data.completed[conceptId]));
          setBookmarked(Boolean(data.bookmarks[conceptId]));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load progress.');
      }
    };
    void recordConceptVisit(conceptId).catch(() => {
      // A visit should never interrupt public learning content.
    });
    void refresh();
    const unsubscribe = subscribeToProgress(() => void refresh());
    return () => {
      active = false;
      unsubscribe();
    };
  }, [conceptId]);

  async function change(kind: 'completed' | 'bookmarked') {
    setBusy(true);
    setError('');
    try {
      if (kind === 'completed') {
        await setConceptCompleted(conceptId, !completed);
        setCompleted(!completed);
      } else {
        await setConceptBookmarked(conceptId, !bookmarked);
        setBookmarked(!bookmarked);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save progress.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="progress-controls">
      <button type="button" disabled={busy} aria-pressed={completed} onClick={() => void change('completed')}>
        {completed ? '✓ Completed' : 'Mark complete'}
      </button>
      <button type="button" disabled={busy} aria-pressed={bookmarked} onClick={() => void change('bookmarked')}>
        {bookmarked ? '★ Bookmarked' : '☆ Bookmark'}
      </button>
      {error && <span className="progress-error" role="alert">{error}</span>}
    </div>
  );
}
