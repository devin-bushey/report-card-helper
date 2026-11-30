import { fillLine } from './pronouns';
import { appendLine, BULLET, isBullet, removeAt, stripBullet } from './text';
import type { CommentList, Pronouns, SectionKind } from './types';

/** One comment bank section with {name} and pronouns already filled in, in bank order. */
export interface FilledSection {
  kind: SectionKind;
  intro: string[];
  lines: string[];
}

/** Fills in {name} and pronouns. List lines drop any bullet typed by hand, since one is added. */
export function fillSection(list: CommentList, name: string, pronouns?: Pronouns): FilledSection {
  const fill = (t: string) => fillLine(t, name, pronouns);
  return {
    kind: list.kind,
    intro: list.intro.map(fill).filter((t) => t.trim()),
    lines: list.items.map((i) => (list.kind === 'list' ? stripBullet(fill(i.text)) : fill(i.text))),
  };
}

/** Whether a section's line is already in the comment. */
export const isLineUsed = (comment: string, kind: SectionKind, line: string) =>
  line.trim().length > 0 && comment.includes(rendered(kind, line));

interface Found {
  start: number;
  end: number;
}

/** How a line from a section appears in the comment. */
export const rendered = (kind: SectionKind, line: string) => (kind === 'list' ? BULLET + line : line);

const insertAt = (text: string, at: number, piece: string) => text.slice(0, at) + piece + text.slice(at);

const tidy = (text: string) =>
  text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * Finds each section's lines in the comment, section by section, so a later section never claims
 * text that sits before an earlier one. Intro lines are not used for this.
 */
function locate(comment: string, sections: FilledSection[]): Found[][] {
  let cursor = 0;
  return sections.map((s) => {
    const found: Found[] = [];
    for (const line of s.lines) {
      const piece = rendered(s.kind, line);
      const at = piece.trim() ? comment.indexOf(piece, cursor) : -1;
      if (at >= 0) found.push({ start: at, end: at + piece.length });
    }
    found.sort((a, b) => a.start - b.start);
    if (found.length) cursor = found[found.length - 1].end;
    return found;
  });
}

/** How many intro lines two list sections share from the top, e.g. "{name} is able to:". */
function sharedIntro(a: FilledSection, b: FilledSection): number {
  if (a.kind !== 'list' || b.kind !== 'list') return 0;
  let n = 0;
  while (n < a.intro.length && n < b.intro.length && a.intro[n].trim() === b.intro[n].trim()) n++;
  return n;
}

/** Joins a sentence to the paragraph before it, unless that ends in a list or a label. */
function sentenceGap(text: string, at: number): string {
  const before = text.slice(0, at).trimEnd();
  const last = before.slice(before.lastIndexOf('\n') + 1).trim();
  return isBullet(last) || last.endsWith(':') ? '\n\n' : ' ';
}

/** Moves a position at the start of a list item up over the intro lines directly above it. */
function aboveIntro(text: string, at: number, intro: string[]): number {
  let pos = at;
  for (let k = intro.length - 1; k >= 0; k--) {
    if (pos === 0 || text[pos - 1] !== '\n') break;
    const lineStart = text.lastIndexOf('\n', pos - 2) + 1;
    if (text.slice(lineStart, pos - 1).trim() !== intro[k].trim()) break;
    pos = lineStart;
  }
  return pos;
}

/**
 * Adds a line from one section, keeping the comment in bank order: after the lines already there
 * from this section or the sections above it, and before lines from the sections below.
 */
export function addFromSection(comment: string, sections: FilledSection[], index: number, line: string): string {
  const s = sections[index];
  const piece = rendered(s.kind, line);
  // Older sections with hand-made bullets and labels keep the simple rules.
  if (s.kind === 'sentences' && (isBullet(line) || line.trim().endsWith(':'))) return appendLine(comment, line);

  // A line holding a whole list (several rows) is always its own paragraph.
  const multi = piece.includes('\n');
  const block = (skip: number) => (s.kind === 'list' ? [...s.intro.slice(skip), piece].join('\n') : piece);
  if (!comment.trim()) return block(0);
  const found = locate(comment, sections);

  // After this section's own lines.
  const own = found[index];
  if (own.length) {
    const at = own[own.length - 1].end;
    const gap = s.kind === 'list' ? '\n' : multi ? '\n\n' : sentenceGap(comment, at);
    return tidy(insertAt(comment, at, gap + piece));
  }

  // After the nearest section above that has lines.
  for (let i = index - 1; i >= 0; i--) {
    if (!found[i].length) continue;
    const at = found[i][found[i].length - 1].end;
    const shared = sharedIntro(sections[i], s);
    // Lists that share an intro line, like "{name} is able to:", stay together.
    const gap = multi ? '\n\n' : s.kind === 'sentences' ? sentenceGap(comment, at) : shared > 0 ? '\n' : '\n\n';
    return tidy(insertAt(comment, at, gap + block(shared)));
  }

  // Before the nearest section below that has lines.
  for (let j = index + 1; j < sections.length; j++) {
    if (!found[j].length) continue;
    const below = sections[j];
    const shared = sharedIntro(s, below);
    let at = found[j][0].start;
    if (below.kind === 'list') at = aboveIntro(comment, at, below.intro.slice(shared));
    const gap = s.kind === 'sentences' && below.kind === 'sentences' && !multi ? ' ' : shared > 0 ? '\n' : '\n\n';
    return tidy(insertAt(comment, at, block(shared) + gap));
  }

  // No bank lines found (typed or rewritten by hand): add at the end.
  const end = comment.trimEnd().length;
  const gap = s.kind === 'sentences' && !multi ? sentenceGap(comment, end) : '\n\n';
  return tidy(comment.slice(0, end) + gap + block(0));
}

/** Removes a line from one section. Removing a list's last bullet also removes its intro lines. */
export function removeFromSection(comment: string, sections: FilledSection[], index: number, line: string): string {
  const s = sections[index];
  const piece = rendered(s.kind, line);
  const at = comment.indexOf(piece);
  if (at < 0) return comment;
  let next = removeAt(comment, at, piece.length);
  if (s.kind !== 'list') return next;

  const found = locate(next, sections);
  if (found[index].length) return next;
  // Remove intro lines from the bottom up, keeping any a neighbouring list still uses.
  for (let k = s.intro.length - 1; k >= 0; k--) {
    const stillUsed = sections.some((o, i) => i !== index && found[i].length > 0 && sharedIntro(o, s) > k);
    if (stillUsed) continue;
    const pos = next.lastIndexOf(s.intro[k], Math.min(at, next.length));
    if (pos >= 0) next = removeAt(next, pos, s.intro[k].length);
  }
  return tidy(next);
}
