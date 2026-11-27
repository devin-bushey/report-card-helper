import { getComment } from './store';
import type { AppData } from './types';

export interface StudentWriteUp {
  name: string;
  parts: { subject: string; text: string }[];
}

/** Every student's comments, in class and tab order. Blank comments and students with none are skipped. */
export function classWriteUp(d: AppData): StudentWriteUp[] {
  return d.students
    .map((student) => ({
      name: student.name.trim(),
      parts: d.subjects
        .map((s) => ({ subject: s.name, text: getComment(d, student.id, s.id).trim() }))
        .filter((p) => p.text),
    }))
    .filter((s) => s.parts.length > 0);
}

export function writeUpText(students: StudentWriteUp[]): string {
  return students
    .map((s) => [s.name, ...s.parts.map((p) => `${p.subject}\n${p.text}`)].join('\n\n'))
    .join('\n\n\n');
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Same content with real headings, so Google Docs shows each student in its outline. */
export function writeUpHtml(students: StudentWriteUp[]): string {
  return students
    .map((s) => {
      const sections = s.parts.map((p) => {
        const paragraphs = p.text.split(/\n+/).map((line) => `<p>${escapeHtml(line)}</p>`);
        return `<h2>${escapeHtml(p.subject)}</h2>${paragraphs.join('')}`;
      });
      return `<h1>${escapeHtml(s.name)}</h1>${sections.join('')}`;
    })
    .join('');
}

/** Copies with headings where the browser allows it, plain text otherwise. */
export async function copyWriteUp(students: StudentWriteUp[]): Promise<void> {
  const text = writeUpText(students);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([writeUpHtml(students)], { type: 'text/html' }),
        }),
      ]);
      return;
    } catch {
      // Fall back to plain text below.
    }
  }
  await navigator.clipboard.writeText(text);
}
