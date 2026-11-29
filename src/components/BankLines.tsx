import { useState } from 'react';
import type { BankLine } from '../ai';
import { AI_SECTION_TITLE } from '../store';
import type { CommentList } from '../types';

const TOKEN = /(\{(?:name|their|them|themselves)\})/i;

/** Shows {name} and pronoun tokens as small chips, so the line reads as a template. */
function Template({ text }: { text: string }) {
  return (
    <span className="bank-line-text">
      {text.split(TOKEN).map((part, i) =>
        TOKEN.test(part) ? (
          <span key={i} className="token">
            {part.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}

interface Props {
  lines: BankLine[];
  /** This subject's sections. */
  lists: CommentList[];
  /** Null saves to a new section. */
  onSave: (listId: string | null, text: string) => void;
}

/** AI lines for the comment bank. Saving them never changes the comment. */
export default function BankLines({ lines, lists, onSave }: Props) {
  return (
    <div className="bank-lines">
      <p className="muted small bank-lines-note">Reusable for any student. Saving doesn't change this comment.</p>
      {lines.map((line) => (
        <BankLineRow key={line.text} line={line} lists={lists} onSave={onSave} />
      ))}
    </div>
  );
}

function BankLineRow({ line, lists, onSave }: { line: BankLine; lists: CommentList[]; onSave: Props['onSave'] }) {
  const suggested = lists.find((l) => l.title.trim().toLowerCase() === line.section.toLowerCase());
  const [listId, setListId] = useState(suggested?.id ?? lists[0]?.id ?? '');
  const savedIn = lists.find((l) => l.items.some((i) => i.text.trim() === line.text.trim()));

  return (
    <div className={`bank-line ${savedIn ? 'bank-line-saved' : ''}`}>
      <Template text={line.text} />
      <div className="bank-line-actions">
        {savedIn ? (
          <span className="small bank-line-done">✓ In {savedIn.title || 'the bank'}</span>
        ) : (
          <>
            {lists.length > 0 ? (
              <select value={listId} onChange={(e) => setListId(e.target.value)} aria-label="Bank section">
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title || 'Untitled section'}
                  </option>
                ))}
              </select>
            ) : (
              <span className="muted small">New section: {AI_SECTION_TITLE}</span>
            )}
            <button type="button" className="btn btn-small" onClick={() => onSave(listId || null, line.text)}>
              Save to bank
            </button>
          </>
        )}
      </div>
    </div>
  );
}
