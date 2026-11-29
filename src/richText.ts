import type { JSONContent } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import { boldRuns, isBullet, stripBullet } from './text';

/*
 * Comments are saved as plain text: one line per row, "• " starts a bullet and **text** is bold.
 * The editor shows the same thing formatted. These turn one into the other, so saved data,
 * the AI, the bank and copying all keep working on text.
 */

const paragraph = (line: string): JSONContent => {
  const content = boldRuns(line)
    .filter((r) => r.text)
    .map((r): JSONContent => (r.bold ? { type: 'text', text: r.text, marks: [{ type: 'bold' }] } : { type: 'text', text: r.text }));
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};

/** Each line becomes a paragraph. Bullet lines in a row become one list. */
export function textToDoc(text: string): JSONContent {
  const content: JSONContent[] = [];
  let list: JSONContent | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (isBullet(line)) {
      const item = { type: 'listItem', content: [paragraph(stripBullet(line))] };
      if (list) list.content!.push(item);
      else content.push((list = { type: 'bulletList', content: [item] }));
    } else {
      list = null;
      content.push(paragraph(line));
    }
  }
  return { type: 'doc', content };
}

/** Where a run of text characters sits in the editor, to find text in it. */
interface Segment {
  at: number;
  pos: number;
  len: number;
}

/** The editor's content as comment text, with where each piece of text sits in the editor. */
export function docToText(doc: PMNode): { text: string; segments: Segment[] } {
  const lines: string[] = [];
  const segments: Segment[] = [];
  let done = 0;

  const addLine = (para: PMNode, pos: number, prefix: string) => {
    if (lines.length) done += 1; // the line break before this line
    let line = prefix;
    const put = (s: string, at: number) => {
      if (!s) return;
      segments.push({ at: done + line.length, pos: at, len: s.length });
      line += s;
    };
    para.forEach((child, offset) => {
      const p = pos + 1 + offset;
      if (child.type.name === 'hardBreak') line += '\n';
      if (!child.isText) return;
      const t = child.text ?? '';
      if (!child.marks.some((m) => m.type.name === 'bold') || !t.trim()) return put(t, p);
      // Spaces stay outside the markers: "**good** work", not "**good **work".
      const lead = t.length - t.trimStart().length;
      const core = t.trim();
      put(t.slice(0, lead), p);
      line += '**';
      put(core, p + lead);
      line += '**';
      put(t.slice(lead + core.length), p + lead + core.length);
    });
    lines.push(line);
    done += line.length;
  };

  const addList = (list: PMNode, pos: number) => {
    list.forEach((item, offset) => {
      const itemPos = pos + 1 + offset;
      let first = true;
      item.forEach((child, childOffset) => {
        const childPos = itemPos + 1 + childOffset;
        // Lists inside lists (from pasting) come out flat, since the text has one level.
        if (child.type.name === 'bulletList') addList(child, childPos);
        else addLine(child, childPos, first ? '• ' : '');
        first = false;
      });
    });
  };

  doc.forEach((node, offset) => {
    if (node.type.name === 'bulletList') addList(node, offset);
    else addLine(node, offset, '');
  });
  return { text: lines.join('\n'), segments };
}

/** The editor position for a place in the comment text. Bullets and ** markers move to the nearest text. */
export function textToPos(segments: Segment[], at: number, side: 'start' | 'end'): number | null {
  if (side === 'start') {
    const s = segments.find((x) => at < x.at + x.len);
    return s ? s.pos + Math.max(0, at - s.at) : null;
  }
  const s = segments.findLast((x) => x.at < at);
  return s ? s.pos + Math.min(s.len, at - s.at) : null;
}
