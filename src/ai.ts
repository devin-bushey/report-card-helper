import { anonymize, restoreName } from './text';
import type { Pronouns } from './types';

export type AiAction = 'polish' | 'shorten';

interface AiRequest {
  action: AiAction;
  comment: string;
  studentName: string;
  pronouns: Pronouns;
  charLimit: number;
  passcode: string;
}

/** Sends the comment to the AI with the student's name removed, then puts the name back. */
export async function askAi({ action, comment, studentName, pronouns, charLimit, passcode }: AiRequest): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-passcode': passcode },
      body: JSON.stringify({ action, text: anonymize(comment, studentName), charLimit, pronouns }),
    });
  } catch {
    throw new Error('Could not reach the AI. Check your internet connection.');
  }

  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || !data.text) {
    throw new Error(data.error ?? `The AI request failed (${res.status}).`);
  }
  return restoreName(data.text, studentName);
}
