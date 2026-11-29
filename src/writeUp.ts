import { getComment, getLevel } from './store';
import { boldRuns, isBullet, isLabel, stripBold, stripBullet } from './text';
import { findLevel, type AppData } from './types';

export interface StudentWriteUp {
  name: string;
  parts: { subject: string; level?: string; text: string }[];
}

/** Every student's comments and levels, in class and tab order. Empty subjects and students are skipped. */
export function classWriteUp(d: AppData): StudentWriteUp[] {
  return d.students
    .map((student) => ({
      name: student.name.trim(),
      parts: d.subjects
        .map((s) => ({
          subject: s.name,
          level: s.graded ? findLevel(getLevel(d, student.id, s.id))?.label : undefined,
          text: getComment(d, student.id, s.id).trim(),
        }))
        .filter((p) => p.text || p.level),
    }))
    .filter((s) => s.parts.length > 0);
}

const heading = (p: StudentWriteUp['parts'][number]) => (p.level ? `${p.subject}: ${p.level}` : p.subject);

export function writeUpText(students: StudentWriteUp[]): string {
  return students
    .map((s) => [s.name, ...s.parts.map((p) => [heading(p), stripBold(p.text)].filter(Boolean).join('\n'))].join('\n\n'))
    .join('\n\n\n');
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One line as HTML, with **bold** text in <strong>. */
const lineHtml = (line: string) =>
  boldRuns(line)
    .map((r) => (r.bold ? `<strong>${escapeHtml(r.text)}</strong>` : escapeHtml(r.text)))
    .join('');

/** One comment as HTML: list items become real bullets, **bold** text and short labels ("Writing:") are bold. */
export function commentHtml(text: string): string {
  const out: string[] = [];
  let items: string[] = [];
  let blank = false;
  const flushList = () => {
    if (items.length) out.push(`<ul>${items.map((i) => `<li>${lineHtml(i)}</li>`).join('')}</ul>`);
    items = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (isBullet(line)) {
      items.push(stripBullet(line));
      blank = false;
      continue;
    }
    flushList();
    if (!line) {
      // Keep one empty line between paragraphs, like the teacher's documents.
      if (!blank && out.length) out.push('<p><br></p>');
      blank = true;
      continue;
    }
    blank = false;
    out.push(isLabel(line) ? `<p><strong>${escapeHtml(stripBold(line))}</strong></p>` : `<p>${lineHtml(line)}</p>`);
  }
  flushList();
  return out.join('');
}

/** Same content with real headings, so Google Docs shows each student in its outline. */
export function writeUpHtml(students: StudentWriteUp[]): string {
  return students
    .map((s) => {
      const sections = s.parts.map((p) => `<h2>${escapeHtml(heading(p))}</h2>${commentHtml(p.text)}`);
      return `<h1>${escapeHtml(s.name)}</h1>${sections.join('')}`;
    })
    .join('');
}

/**
 * Copies formatted text (real bullets and bold labels in Google Docs) where the browser allows it,
 * with plain text for places that only take plain text.
 */
export async function copyRich(text: string, html: string): Promise<void> {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return;
    } catch {
      // Fall back to plain text below.
    }
  }
  await navigator.clipboard.writeText(text);
}

export const copyWriteUp = (students: StudentWriteUp[]) => copyRich(writeUpText(students), writeUpHtml(students));

export const copyComment = (text: string) => copyRich(stripBold(text), commentHtml(text));
