const NAME_TOKEN = /\{name\}/gi;

/** Placeholder sent to the AI in place of the student's name. */
export const STUDENT_PLACEHOLDER = '[Student]';

export function fillName(text: string, name: string): string {
  return text.replace(NAME_TOKEN, name.trim() || 'Student');
}

/** Adds a sentence to the end of a comment with sensible spacing. */
export function appendLine(comment: string, line: string): string {
  if (!comment.trim()) return line;
  return /\s$/.test(comment) ? comment + line : `${comment} ${line}`;
}

export function isUsed(comment: string, filledLine: string): boolean {
  return filledLine.length > 0 && comment.includes(filledLine);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Swaps the student's name for a placeholder so the name is never sent to the AI. */
export function anonymize(text: string, name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return text;
  // Unicode-aware word boundaries so names like "Zoé" or "Anaïs" match.
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(trimmed)}(?![\\p{L}\\p{N}])`, 'gu');
  return text.replace(pattern, STUDENT_PLACEHOLDER);
}

export function restoreName(text: string, name: string): string {
  return text.split(STUDENT_PLACEHOLDER).join(name.trim());
}

/** Removes the first copy of a line from a comment and tidies the spacing left behind. */
export function removeLine(comment: string, line: string): string {
  const i = comment.indexOf(line);
  if (i < 0 || !line) return comment;
  return (comment.slice(0, i) + comment.slice(i + line.length))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim();
}
