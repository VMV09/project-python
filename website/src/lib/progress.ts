import { getSupabaseClient } from './supabase';

const STORAGE_KEY = 'project-python:progress:v1';
const CHANGE_EVENT = 'project-python:progress-change';
const CONCEPT_ID = /^[a-z0-9][a-z0-9_-]{0,127}$/;

export interface LastVisit {
  conceptId: string;
  visitedAt: string;
}

export interface ProgressData {
  completed: Record<string, string>;
  bookmarks: Record<string, string>;
  lastVisited: LastVisit | null;
}

interface StoredProgress extends ProgressData {
  version: 1;
}

const emptyProgress = (): StoredProgress => ({
  version: 1,
  completed: {},
  bookmarks: {},
  lastVisited: null,
});

function validConceptId(conceptId: string): void {
  if (!CONCEPT_ID.test(conceptId)) throw new Error('Invalid concept ID.');
}

function dateMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, date]) => CONCEPT_ID.test(key) &&
        typeof date === 'string' && !Number.isNaN(Date.parse(date)),
    ),
  );
}

/** Local progress remains on this device until the learner explicitly syncs it. */
export function readLocalProgress(): ProgressData {
  if (typeof window === 'undefined') return emptyProgress();
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<StoredProgress> | null;
    if (parsed?.version !== 1) return emptyProgress();
    const visit = parsed.lastVisited;
    return {
      completed: dateMap(parsed.completed),
      bookmarks: dateMap(parsed.bookmarks),
      lastVisited: visit && CONCEPT_ID.test(visit.conceptId) &&
        !Number.isNaN(Date.parse(visit.visitedAt)) ? visit : null,
    };
  } catch {
    return emptyProgress();
  }
}

function writeLocalProgress(data: ProgressData): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...data }));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearLocalProgress(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function hasLocalProgress(): boolean {
  const data = readLocalProgress();
  return Object.keys(data.completed).length > 0 ||
    Object.keys(data.bookmarks).length > 0 || Boolean(data.lastVisited);
}

export function subscribeToProgress(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CHANGE_EVENT, listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

async function userId(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session?.user.id ?? null;
}

/** Reads the signed-in account when present, otherwise this device's data. */
export async function getProgressData(): Promise<ProgressData> {
  const client = getSupabaseClient();
  const id = await userId();
  if (!client || !id) return readLocalProgress();

  const [completions, bookmarks, profile] = await Promise.all([
    client.from('concept_progress').select('concept_id, completed_at').eq('user_id', id),
    client.from('bookmarks').select('concept_id, created_at').eq('user_id', id),
    client.from('profiles').select('last_visited_concept_id, last_visited_at').eq('id', id).single(),
  ]);
  if (completions.error) throw completions.error;
  if (bookmarks.error) throw bookmarks.error;
  if (profile.error) throw profile.error;

  return {
    completed: Object.fromEntries(
      (completions.data ?? []).map((row) => [row.concept_id, row.completed_at]),
    ),
    bookmarks: Object.fromEntries(
      (bookmarks.data ?? []).map((row) => [row.concept_id, row.created_at]),
    ),
    lastVisited: profile.data?.last_visited_concept_id && profile.data?.last_visited_at
      ? {
          conceptId: profile.data.last_visited_concept_id,
          visitedAt: profile.data.last_visited_at,
        }
      : null,
  };
}

export async function setConceptCompleted(conceptId: string, completed: boolean): Promise<void> {
  validConceptId(conceptId);
  const client = getSupabaseClient();
  const id = await userId();
  if (!client || !id) {
    const data = readLocalProgress();
    if (completed) data.completed[conceptId] = new Date().toISOString();
    else delete data.completed[conceptId];
    writeLocalProgress(data);
    return;
  }

  const result = completed
    ? await client.from('concept_progress').upsert(
        { user_id: id, concept_id: conceptId },
        { onConflict: 'user_id,concept_id', ignoreDuplicates: true },
      )
    : await client.from('concept_progress').delete()
        .eq('user_id', id).eq('concept_id', conceptId);
  if (result.error) throw result.error;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export async function setConceptBookmarked(conceptId: string, bookmarked: boolean): Promise<void> {
  validConceptId(conceptId);
  const client = getSupabaseClient();
  const id = await userId();
  if (!client || !id) {
    const data = readLocalProgress();
    if (bookmarked) data.bookmarks[conceptId] = new Date().toISOString();
    else delete data.bookmarks[conceptId];
    writeLocalProgress(data);
    return;
  }

  const result = bookmarked
    ? await client.from('bookmarks').upsert(
        { user_id: id, concept_id: conceptId },
        { onConflict: 'user_id,concept_id', ignoreDuplicates: true },
      )
    : await client.from('bookmarks').delete()
        .eq('user_id', id).eq('concept_id', conceptId);
  if (result.error) throw result.error;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export async function recordConceptVisit(conceptId: string): Promise<void> {
  validConceptId(conceptId);
  const client = getSupabaseClient();
  const id = await userId();
  if (!client || !id) {
    const data = readLocalProgress();
    data.lastVisited = { conceptId, visitedAt: new Date().toISOString() };
    writeLocalProgress(data);
    return;
  }
  const { error } = await client.rpc('record_concept_visit', { p_concept_id: conceptId });
  if (error) throw error;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Explicit, idempotent merge. Local state is removed only after every write succeeds. */
export async function syncLocalProgress(): Promise<void> {
  const client = getSupabaseClient();
  const id = await userId();
  if (!client || !id) throw new Error('Sign in to sync your progress.');

  const local = readLocalProgress();
  const completionRows = Object.entries(local.completed).map(([concept_id, completed_at]) => ({
    user_id: id, concept_id, completed_at,
  }));
  const bookmarkRows = Object.entries(local.bookmarks).map(([concept_id, created_at]) => ({
    user_id: id, concept_id, created_at,
  }));

  if (completionRows.length) {
    const { error } = await client.from('concept_progress').upsert(completionRows, {
      onConflict: 'user_id,concept_id', ignoreDuplicates: true,
    });
    if (error) throw error;
  }
  if (bookmarkRows.length) {
    const { error } = await client.from('bookmarks').upsert(bookmarkRows, {
      onConflict: 'user_id,concept_id', ignoreDuplicates: true,
    });
    if (error) throw error;
  }
  if (local.lastVisited) {
    const { error } = await client.rpc('record_concept_visit', {
      p_concept_id: local.lastVisited.conceptId,
    });
    if (error) throw error;
  }
  clearLocalProgress();
}
