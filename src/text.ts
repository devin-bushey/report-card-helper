import type { Pronouns } from './types';

const NAME_TOKEN = /\{name\}/gi;

/** Hidden cap on comment length, so a huge paste can't bloat the saved data. */
export const MAX_COMMENT_WORDS = 5000;

/** Bullet marks and lone ** markers are not words. */
export const countWords = (text: string) => text.match(/\S+/g)?.filter((w) => !/^[-•*]+$/.test(w)).length ?? 0;

/** Cuts the text after MAX_COMMENT_WORDS words. */
export function capWords(text: string): string {
  const words = [...text.matchAll(/\S+/g)];
  if (words.length <= MAX_COMMENT_WORDS) return text;
  const last = words[MAX_COMMENT_WORDS - 1];
  return text.slice(0, last.index + last[0].length);
}

/** Placeholder sent to the AI in place of the student's name. */
export const STUDENT_PLACEHOLDER = '[Student]';

const PRONOUN_WORDS: Record<Pronouns, Record<'their' | 'them' | 'themselves', string>> = {
  she: { their: 'her', them: 'her', themselves: 'herself' },
  he: { their: 'his', them: 'him', themselves: 'himself' },
  they: { their: 'their', them: 'them', themselves: 'themselves' },
};

/** Fills {name}, {their}, {them} and {themselves} for one student. A capital in the token keeps a capital. */
export function fillLine(text: string, name: string, pronouns: Pronouns = 'they'): string {
  return text
    .replace(NAME_TOKEN, name.trim() || 'Student')
    .replace(/\{(their|them|themselves)\}/gi, (token, word: string) => {
      const filled = PRONOUN_WORDS[pronouns][word.toLowerCase() as 'their'];
      return token[1] === token[1].toUpperCase() ? filled[0].toUpperCase() + filled.slice(1) : filled;
    });
}

/** What starts a list item. "- " typed by hand works too. */
export const BULLET = '• ';
const BULLET_START = /^\s*[-•]\s+/;

export const isBullet = (line: string) => BULLET_START.test(line);
export const stripBullet = (line: string) => line.replace(BULLET_START, '');

/** A short label line such as "Writing:". Longer lines ending in ":" ("Ava is able to:") are not labels. */
export const isLabel = (line: string) => /:\s*$/.test(line) && line.trim().split(/\s+/).length <= 3;

/**
 * Adds a line to the end of a comment. Sentences join with a space. A heading (ends in ":") starts a
 * new paragraph, bullets ("- ") go on their own line, and text after a list starts a new paragraph.
 */
export function appendLine(comment: string, line: string): string {
  if (!comment.trim()) return line;
  const body = comment.replace(/\s+$/, '');
  const last = body.slice(body.lastIndexOf('\n') + 1).trim();
  if (last.endsWith(':') || isBullet(line)) return `${body}\n${line}`;
  if (line.trim().endsWith(':') || isBullet(last)) return `${body}\n\n${line}`;
  return /\s$/.test(comment) ? comment + line : `${comment} ${line}`;
}

export function isUsed(comment: string, filledLine: string): boolean {
  return filledLine.length > 0 && comment.includes(filledLine);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Replaces every whole-word use of a name. */
export function swapName(text: string, from: string, to: string, ignoreCase = false): string {
  const trimmed = from.trim();
  if (!trimmed) return text;
  // Unicode-aware word boundaries so names like "Zoé" or "Anaïs" match.
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(trimmed)}(?![\\p{L}\\p{N}])`, ignoreCase ? 'giu' : 'gu');
  return text.replace(pattern, () => to);
}

/** Swaps the student's name for a placeholder so the name is never sent to the AI. */
export const anonymize = (text: string, name: string) => swapName(text, name, STUDENT_PLACEHOLDER);

export function restoreName(text: string, name: string): string {
  return text.split(STUDENT_PLACEHOLDER).join(name.trim());
}

/** Removes the first copy of a line from a comment and tidies the spacing left behind. */
export function removeLine(comment: string, line: string): string {
  const i = comment.indexOf(line);
  if (i < 0 || !line) return comment;
  return removeAt(comment, i, line.length);
}

/** Removes text at a position. A line on its own row takes its line break with it. */
export function removeAt(comment: string, i: number, length: number): string {
  let start = i;
  let end = i + length;
  // A line on its own row (a bullet or heading) takes its line break with it.
  const ownRow = (start === 0 || comment[start - 1] === '\n') && (end === comment.length || comment[end] === '\n');
  if (ownRow) {
    if (end < comment.length) end += 1;
    else if (start > 0) start -= 1;
  }
  return (comment.slice(0, start) + comment.slice(end))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Splits a pasted class list into names: one per line, blank lines dropped. */
export function parseNames(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\t+/g, ' ').trim())
    .filter(Boolean);
}

/** Bold text is saved **like this** and becomes real bold when copied. */
const BOLD_RUN = /\*\*(.+?)\*\*/g;

/** The comment without bold markers, for places that only take plain text. */
export const stripBold = (text: string) => text.replace(BOLD_RUN, '$1');

/** Splits a line into plain and bold runs. */
export function boldRuns(line: string): { text: string; bold: boolean }[] {
  const runs: { text: string; bold: boolean }[] = [];
  let at = 0;
  for (const m of line.matchAll(BOLD_RUN)) {
    if (m.index > at) runs.push({ text: line.slice(at, m.index), bold: false });
    runs.push({ text: m[1], bold: true });
    at = m.index + m[0].length;
  }
  if (at < line.length) runs.push({ text: line.slice(at), bold: false });
  return runs;
}

/** Replaces the first copy of `from`. Returns null when it isn't there, e.g. after the teacher retyped it. */
export function replaceOnce(comment: string, from: string, to: string): string | null {
  const i = comment.indexOf(from);
  if (i < 0 || !from) return null;
  if (!to) return removeAt(comment, i, from.length);
  return comment.slice(0, i) + to + comment.slice(i + from.length);
}

export interface DiffPart {
  text: string;
  kind: 'same' | 'del' | 'add';
}

/** Word-by-word changes from `a` to `b`, for showing what a suggestion changes. */
export function wordDiff(a: string, b: string): DiffPart[] {
  // Each word keeps the spaces after it. Words are compared without them.
  const split = (s: string) => s.match(/\S+\s*/g) ?? [];
  const x = split(a);
  const y = split(b);
  const same = (i: number, j: number) => x[i].trim() === y[j].trim();
  // lcs[i][j]: how many words x from i and y from j have in common, in order.
  const lcs = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      lcs[i][j] = same(i, j) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  const push = (text: string, kind: DiffPart['kind']) => {
    const last = parts[parts.length - 1];
    if (last?.kind === kind) last.text += text;
    else parts.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (same(i, j)) {
      push(y[j], 'same');
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push(x[i++], 'del');
    else push(y[j++], 'add');
  }
  while (i < x.length) push(x[i++], 'del');
  while (j < y.length) push(y[j++], 'add');
  return parts;
}
