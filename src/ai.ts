import { DEFAULT_AI_STYLE } from './seed';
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
  passcode: string;
  /** Saved tone notes from Settings. Blank uses the default. */
  style: string;
  /** One-off request for this comment, e.g. "make it more encouraging". */
  note?: string;
}

/** Sends the comment to the AI with the student's name removed, then puts the name back. */
/** Thrown when the passcode is wrong, so the editor can ask for it again. */
export class WrongPasscodeError extends Error {}

export async function askAi({ action, comment, studentName, pronouns, charLimit, passcode, style, note = '' }: AiRequest): Promise<string> {
  const hide = (text: string) => anonymize(text, studentName);
  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-passcode': passcode },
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
  if (res.status === 401) throw new WrongPasscodeError(data.error ?? 'Wrong passcode.');
  if (!res.ok || !data.text) {
    throw new Error(data.error ?? `The AI request failed (${res.status}).`);
  }
  return restoreName(data.text, studentName);
}
