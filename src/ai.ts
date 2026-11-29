import { DEFAULT_AI_STYLE } from './seed';
import { accessToken } from './supabase';
import { anonymize, BULLET, isBullet, restoreName, STUDENT_PLACEHOLDER } from './text';
import type { Pronouns } from './types';

/** Keep in sync with netlify/functions/ai.mts. */
export const MAX_STYLE_CHARS = 1000;
export const MAX_NOTE_CHARS = 500;
const MAX_INPUT_CHARS = 40000;
const MAX_MESSAGES = 10;

/** One-click tones for Polish. Keep the ids in sync with TONES in the function. */
export const TONES = [
  { id: 'warmer', label: 'Warmer' },
  { id: 'direct', label: 'More direct' },
  { id: 'encouraging', label: 'More encouraging' },
  { id: 'simpler', label: 'Simpler' },
  { id: 'formal', label: 'More formal' },
] as const;
export type Tone = (typeof TONES)[number]['id'];

/** One suggested change to one sentence. */
export interface Edit {
  from: string;
  to: string;
  why: string;
}

/** A reusable comment bank line, written with {name} and pronoun tokens. */
export interface BankLine {
  text: string;
  /** Title of the section the AI thinks it fits, or blank. */
  section: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  /** Assistant only: sentences ready to add to the comment. */
  sentences?: string[];
  /** Assistant only: changes to the comment, each used or skipped by the teacher. */
  edits?: (Edit & { id: number; status: 'pending' | 'accepted' | 'rejected' })[];
  /** Assistant only: lines the teacher can save to the comment bank. */
  bankLines?: BankLine[];
}

/** Thrown when nobody is signed in, so the editor can ask them to sign in. */
export class NotSignedInError extends Error {}

interface Student {
  studentName: string;
  pronouns: Pronouns;
  /** Saved tone notes from Settings. Blank uses the default. */
  style: string;
}

/** Replaces every string in a value, however deeply nested. */
function mapStrings<T>(value: T, f: (s: string) => string): T {
  if (typeof value === 'string') return f(value) as T;
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, f)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, f)])) as T;
  }
  return value;
}

/**
 * The only way to call the AI. Every string in `texts` has the student's name swapped for a placeholder
 * before it is sent, and every string in the reply gets the name back.
 */
async function askAi<T>(
  action: 'polish' | 'shorten' | 'chat',
  { studentName, pronouns, style }: Student,
  options: { tone?: Tone },
  texts: Record<string, unknown>,
): Promise<T> {
  const token = await accessToken();
  if (!token) throw new NotSignedInError('Sign in to use the AI.');
  const hidden: Record<string, unknown> = mapStrings({ ...texts, style: style.trim() || DEFAULT_AI_STYLE }, (s) => anonymize(s, studentName));
  // Clip after hiding, since the placeholder can be longer than the name.
  if (typeof hidden.style === 'string') hidden.style = hidden.style.slice(0, MAX_STYLE_CHARS);
  if (typeof hidden.note === 'string') hidden.note = hidden.note.trim().slice(0, MAX_NOTE_CHARS);

  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, pronouns, ...options, ...hidden }),
    });
  } catch {
    throw new Error('Could not reach the AI. Check your internet connection.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 401) throw new NotSignedInError(data.error ?? 'Sign in to use the AI.');
  if (!res.ok) throw new Error(data.error ?? `The AI request failed (${res.status}).`);
  return mapStrings(data as T, (s) => restoreName(s, studentName));
}

interface CommentRequest extends Student {
  comment: string;
  /** One-off request for this comment, e.g. "mention her reading". */
  note?: string;
}

/** Sentence-by-sentence suggestions. Drops any that don't match the comment as it is now. */
export async function polishSuggestions({ comment, note = '', tone, ...student }: CommentRequest & { tone?: Tone }): Promise<Edit[]> {
  const { edits } = await askAi<{ edits?: Edit[] }>('polish', student, { tone }, { text: comment, note });
  return matchingEdits(comment, edits);
}

/** Drops edits that don't match the comment, change nothing, or repeat. */
function matchingEdits(comment: string, edits: Edit[] | undefined): Edit[] {
  const seen = new Set<string>();
  const result: Edit[] = [];
  for (const edit of edits ?? []) {
    const from = edit.from.trim();
    // Keep inner line breaks, but not ones at the ends.
    let to = edit.to.replace(/^\s+|\s+$/g, '');
    if (!from || from === to || seen.has(from) || !comment.includes(from)) continue;
    // Keep the bullet if the AI dropped it.
    if (isBullet(from) && to && !isBullet(to)) to = BULLET + to;
    seen.add(from);
    result.push({ from, to, why: edit.why.trim() });
  }
  return result;
}

export async function shortenComment({ comment, note = '', ...student }: CommentRequest): Promise<string> {
  const { text } = await askAi<{ text?: string }>('shorten', student, {}, { text: comment, note });
  if (!text) throw new Error('The AI did not send back a comment. Please try again.');
  return text;
}

interface ChatRequest extends Student {
  messages: ChatMessage[];
  comment: string;
  subject: string;
  level: string;
  /** Titles of this subject's comment bank sections. */
  sections: string[];
}

/** What an earlier reply said, as text, so the AI knows what it already suggested. */
function replyAsText(m: ChatMessage): string {
  const parts = [m.text];
  if (m.sentences?.length) parts.push(`Sentences:\n${m.sentences.map((s) => `- ${s}`).join('\n')}`);
  if (m.edits?.length) parts.push(`Suggested changes:\n${m.edits.map((e) => `- "${e.from}" -> "${e.to}"`).join('\n')}`);
  if (m.bankLines?.length) parts.push(`Comment bank lines:\n${m.bankLines.map((b) => `- ${b.text}`).join('\n')}`);
  return parts.filter(Boolean).join('\n\n');
}

/** Ideas and answers. May suggest changes, but never changes the comment itself. */
export async function askChat({ messages, comment, subject, level, sections, ...student }: ChatRequest): Promise<{
  reply: string;
  sentences: string[];
  edits: Edit[];
  bankLines: BankLine[];
}> {
  const history = messages.slice(-MAX_MESSAGES).map((m) => ({
    role: m.role,
    content: (m.role === 'assistant' ? replyAsText(m) : m.text).slice(0, MAX_INPUT_CHARS - 200),
  }));
  const reply = await askAi<{ reply?: string; sentences?: string[]; edits?: Edit[]; bankLines?: BankLine[] }>('chat', student, {}, {
    messages: history,
    comment: comment.slice(0, MAX_INPUT_CHARS - 200),
    subject: subject.slice(0, 100),
    level,
    sections: sections.slice(0, 30).map((t) => t.slice(0, 100)),
  });
  // Bank lines are for any student, so the name goes back to {name}.
  const toToken = (text: string) => anonymize(text, student.studentName).split(STUDENT_PLACEHOLDER).join('{name}');
  return {
    reply: reply.reply ?? '',
    sentences: reply.sentences ?? [],
    edits: matchingEdits(comment, reply.edits),
    bankLines: (reply.bankLines ?? []).map((b) => ({ ...b, text: toToken(b.text) })),
  };
}
