import { DEFAULT_AI_STYLE } from './seed';
import { accessToken } from './supabase';
import { anonymize, restoreName } from './text';
import type { Pronouns } from './types';

export type AiAction = 'polish' | 'shorten';

/** Keep in sync with netlify/functions/ai.mts. */
export const MAX_STYLE_CHARS = 1000;
export const MAX_NOTE_CHARS = 500;

interface AiRequest {
  action: AiAction;
  comment: string;
  studentName: string;
  pronouns: Pronouns;
  charLimit: number;
  /** Saved tone notes from Settings. Blank uses the default. */
  style: string;
  /** One-off request for this comment, e.g. "make it more encouraging". */
  note?: string;
}

/** Thrown when nobody is signed in, so the editor can ask them to sign in. */
export class NotSignedInError extends Error {}

/** Sends the comment to the AI with the student's name removed, then puts the name back. */
export async function askAi({ action, comment, studentName, pronouns, charLimit, style, note = '' }: AiRequest): Promise<string> {
  const token = await accessToken();
  if (!token) throw new NotSignedInError('Sign in to use Polish and Shorten.');
  const hide = (text: string) => anonymize(text, studentName);
  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        action,
        text: hide(comment),
        charLimit,
        pronouns,
        style: hide(style.trim() || DEFAULT_AI_STYLE).slice(0, MAX_STYLE_CHARS),
        note: hide(note.trim()).slice(0, MAX_NOTE_CHARS),
      }),
    });
  } catch {
    throw new Error('Could not reach the AI. Check your internet connection.');
  }

  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (res.status === 401) throw new NotSignedInError(data.error ?? 'Sign in to use Polish and Shorten.');
  if (!res.ok || !data.text) {
    throw new Error(data.error ?? `The AI request failed (${res.status}).`);
  }
  return restoreName(data.text, studentName);
}
