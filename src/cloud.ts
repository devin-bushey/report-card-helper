import { parseData } from './store';
import { supabase } from './supabase';
import type { AppData } from './types';

const META_KEY = 'report-card-helper:cloud';
const BACKUP_PREFIX = 'report-card-helper:data:backup:';

export interface CloudCopy {
  rev: number;
  data: AppData;
  /** The row's data as stored, before parseData upgraded it. Patches are worked out against this. */
  stored: unknown;
  updatedAt: string;
}

/** JSON with sorted keys. Postgres reorders keys, so plain JSON.stringify can't compare copies. */
export function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** What this device knows about the cloud copy. Shared by all tabs through localStorage. */
export interface SyncMeta {
  userId: string;
  /** The cloud rev this device's data is based on. 0 means never synced. */
  rev: number;
  /** This device has changes the cloud doesn't have yet. */
  dirty: boolean;
}

export function loadMeta(): SyncMeta | null {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) ?? 'null') as SyncMeta | null;
    return m && typeof m.userId === 'string' && typeof m.rev === 'number' ? m : null;
  } catch {
    return null;
  }
}

export const saveMeta = (m: SyncMeta) => localStorage.setItem(META_KEY, JSON.stringify(m));
export const clearMeta = () => localStorage.removeItem(META_KEY);

/** Keeps a copy of data that is about to be replaced, so a wrong choice can be undone by hand. */
export function backUp(data: AppData): void {
  try {
    localStorage.setItem(`${BACKUP_PREFIX}${Date.now()}`, JSON.stringify(data));
  } catch {
    // Storage full. The cloud or the other copy still has the data.
  }
}

/** Thrown for network or server problems. The data is still saved on this device. */
export class CloudError extends Error {}

function fail(message: string): never {
  throw new CloudError(navigator.onLine ? message : 'Offline');
}

/** The signed-in teacher's saved copy, or null if they have never saved. */
export async function loadCloud(): Promise<CloudCopy | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('app_data').select('rev, data, updated_at').maybeSingle();
  if (error) fail("Couldn't load from the cloud.");
  if (!data) return null;
  return { rev: data.rev, data: parseData(JSON.stringify(data.data)), stored: data.data, updatedAt: data.updated_at };
}

/** The top-level keys of data that differ from base. All of them when there is no base. */
function changedKeys(data: AppData, base: unknown): Partial<AppData> {
  const b = base && typeof base === 'object' ? (base as Record<string, unknown>) : null;
  if (!b) return data;
  return Object.fromEntries(
    Object.entries(data).filter(([k, v]) => !(k in b) || stable(v) !== stable(b[k])),
  ) as Partial<AppData>;
}

/**
 * Saves only if the cloud is still at baseRev. Returns the new rev, or null when another
 * device saved first. With base (what the cloud holds at baseRev), only changed keys are sent.
 */
export async function saveCloud(data: AppData, baseRev: number, base?: unknown): Promise<number | null> {
  if (!supabase) fail('Cloud save is not set up.');
  if (baseRev === 0) {
    const { error } = await supabase.from('app_data').insert({ data, rev: 1 });
    if (error?.code === '23505') return null; // a row already exists
    if (error) fail("Couldn't save to the cloud.");
    return 1;
  }
  const patch = changedKeys(data, base);
  if (Object.keys(patch).length === 0) return baseRev;
  const { data: rev, error } = await supabase.rpc('save_data', { base_rev: baseRev, patch });
  if (error) fail("Couldn't save to the cloud.");
  return typeof rev === 'number' ? rev : null;
}
