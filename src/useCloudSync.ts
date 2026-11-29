import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { backUp, clearMeta, CloudError, loadCloud, loadMeta, saveCloud, saveMeta, stable, type CloudCopy } from './cloud';
import { createSeedData } from './seed';
import { saveData } from './store';
import { needsPassword, onSession, signOut, supabase } from './supabase';
import type { AppData } from './types';

export type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'saved' | 'offline' | 'error' | 'conflict';

/** What the app shows: the sign-in page, a loading screen, the choose-password step, or the app. */
export type Gate = 'loading' | 'signed-out' | 'password' | 'open';

const SAVE_DELAY_MS = 2000;
const RETRY_MS = 30000;

/**
 * Keeps this device's data and the signed-in teacher's cloud copy the same. localStorage is
 * still the first save; the cloud follows a moment later.
 */
export function useCloudSync(data: AppData, setData: (d: AppData) => void) {
  const [session, setSession] = useState<Session | null>(null);
  // False until the saved sign-in has been read, so the sign-in page doesn't flash on reload.
  const [authReady, setAuthReady] = useState(!supabase);
  // The account whose cloud copy has been loaded on this device since sign-in.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>(supabase ? 'signed-out' : 'off');
  const [conflict, setConflict] = useState<CloudCopy | null>(null);

  const userId = session?.user.id;
  const userRef = useRef(userId);
  userRef.current = userId;
  const dataRef = useRef(data);
  dataRef.current = data;
  const conflictRef = useRef(conflict);
  conflictRef.current = conflict;
  const busy = useRef(false);
  const signingOut = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // What the cloud row holds at this rev, so saves can send only the keys that changed.
  const synced = useRef<{ rev: number; data: unknown } | null>(null);

  useEffect(
    () =>
      onSession((s) => {
        setSession(s);
        setAuthReady(true);
      }),
    [],
  );

  /** Puts cloud data on this device without counting it as a local change. */
  const applyCopy = useCallback(
    (copy: CloudCopy, uid: string) => {
      saveData(copy.data);
      saveMeta({ userId: uid, rev: copy.rev, dirty: false });
      synced.current = { rev: copy.rev, data: copy.stored };
      setData(copy.data);
    },
    [setData],
  );

  const sync = useCallback(async () => {
    const uid = userRef.current;
    clearTimeout(timer.current);
    if (!uid || conflictRef.current || signingOut.current) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setStatus('syncing');
    try {
      const local = dataRef.current;
      const saved = loadMeta();
      // A device that never synced with this account: anything with students is worth keeping.
      const meta = saved?.userId === uid ? saved : { userId: uid, rev: 0, dirty: local.students.length > 0 };

      const pushed = (rev: number) => {
        const changedSince = dataRef.current !== local;
        saveMeta({ userId: uid, rev, dirty: changedSince });
        synced.current = { rev, data: local };
        if (changedSince) again.current = true;
        setStatus(changedSince ? 'syncing' : 'saved');
      };

      if (meta.dirty && meta.rev > 0) {
        const base = synced.current?.rev === meta.rev ? synced.current.data : undefined;
        const rev = await saveCloud(local, meta.rev, base);
        if (rev !== null) return pushed(rev);
      }
      const cloud = await loadCloud();
      if (!cloud) {
        const rev = await saveCloud(local, 0);
        if (rev === null) again.current = true;
        else pushed(rev);
        return;
      }
      synced.current = { rev: cloud.rev, data: cloud.stored };
      if (cloud.rev === meta.rev && !meta.dirty) {
        setStatus('saved');
      } else if (stable(cloud.data) === stable(local)) {
        saveMeta({ userId: uid, rev: cloud.rev, dirty: false });
        setStatus('saved');
      } else if (!meta.dirty) {
        applyCopy(cloud, uid);
        setStatus('saved');
      } else {
        setConflict(cloud);
        setStatus('conflict');
      }
    } catch (err) {
      console.error('Cloud sync failed', err);
      setStatus(err instanceof CloudError && err.message === 'Offline' ? 'offline' : 'error');
      timer.current = setTimeout(() => void sync(), RETRY_MS);
    } finally {
      setLoadedFor(uid);
      busy.current = false;
      if (again.current) {
        again.current = false;
        timer.current = setTimeout(() => void sync(), 0);
      }
    }
  }, [applyCopy]);

  // Sync on sign-in, and show the right status on sign-out.
  useEffect(() => {
    if (userId) void sync();
    else setStatus(supabase ? 'signed-out' : 'off');
  }, [userId, sync]);

  // Save before the tab is hidden, check for other devices' changes when it comes back, retry when online.
  useEffect(() => {
    const onVisible = () => void sync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [sync]);

  /** Call after this tab saved a change of its own. */
  const changed = useCallback(() => {
    const uid = userRef.current;
    if (!uid) return;
    const meta = loadMeta();
    if (meta?.userId === uid) saveMeta({ ...meta, dirty: true });
    // Show "Saving…" right away, so the header never says Saved while a change is waiting.
    if (!conflictRef.current) setStatus('syncing');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void sync(), SAVE_DELAY_MS);
  }, [sync]);

  /** Settles a conflict. The copy not chosen is kept as a backup in this browser. */
  const resolve = (keep: 'cloud' | 'device') => {
    const uid = userRef.current;
    if (!conflict || !uid) return;
    if (keep === 'cloud') {
      backUp(dataRef.current);
      applyCopy(conflict, uid);
    } else {
      backUp(conflict.data);
      saveMeta({ userId: uid, rev: conflict.rev, dirty: true });
    }
    conflictRef.current = null;
    setConflict(null);
    void sync();
  };

  /** Signs out and removes the data from this device. Refuses if the cloud is missing changes. */
  const signOutHere = async (): Promise<string | null> => {
    if (loadMeta()?.dirty || busy.current) return "Some changes haven't reached the cloud yet. Try again in a moment.";
    // Clear this device first, so the signed-out screen never shows the old class.
    signingOut.current = true;
    clearTimeout(timer.current);
    setLoadedFor(null);
    clearMeta();
    synced.current = null;
    const fresh = createSeedData();
    saveData(fresh);
    setData(fresh);
    try {
      await signOut();
    } finally {
      signingOut.current = false;
    }
    return null;
  };

  const gate: Gate = !supabase
    ? 'open'
    : !authReady
      ? 'loading'
      : !userId
        ? 'signed-out'
        : needsPassword(session)
          ? 'password'
          : loadedFor !== userId
            ? 'loading'
            : 'open';

  return { email: session?.user.email, gate, status, conflict, resolve, changed, signOutHere };
}
