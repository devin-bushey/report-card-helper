import { useState } from 'react';
import { askChat, NotSignedInError, type BankLine } from '../ai';
import { AI_SECTION_TITLE } from '../store';
import type { CommentList, Pronouns } from '../types';

const TOKEN = /(\{[a-z]+(?:\/[a-z]+)*(?:['’][a-z]+)?\})/i;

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

interface SuggestProps {
  studentName: string;
  pronouns: Pronouns;
  subjectName: string;
  /** e.g. "Developing", or blank. */
  levelLabel: string;
  comment: string;
  aiStyle: string;
  lists: CommentList[];
  onSave: Props['onSave'];
  onSignIn: () => void;
}

/** The Bank row: asks the AI for reusable lines for this subject and level. */
export function SuggestBankLines({ studentName, pronouns, subjectName, levelLabel, comment, aiStyle, lists, onSave, onSignIn }: SuggestProps) {
  const [lines, setLines] = useState<BankLine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needSignIn, setNeedSignIn] = useState<string | null>(null);
  const at = levelLabel ? ` at the ${levelLabel} level` : '';

  const suggest = async () => {
    setBusy(true);
    setError(null);
    setNeedSignIn(null);
    try {
      const reply = await askChat({
        messages: [{ role: 'user', text: `Suggest 4 reusable comment bank lines for ${subjectName}${at}.` }],
        comment,
        subject: subjectName,
        level: levelLabel,
        sections: lists.map((l) => l.title),
        studentName,
        pronouns,
        style: aiStyle,
      });
      if (!reply.bankLines.length) setError('The AI did not suggest any lines. Please try again.');
      setLines(reply.bankLines);
    } catch (err) {
      if (err instanceof NotSignedInError) setNeedSignIn(err.message);
      else setError(err instanceof Error ? err.message : 'The AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="ai-tools">
        <button type="button" className="btn btn-small" onClick={suggest} disabled={busy} title="New lines you can save and reuse for any student">
          {busy ? 'Brainstorming…' : '+ Suggest new lines'}
        </button>
        <span className="muted small">For any student in {subjectName}</span>
        {lines && lines.length > 0 && !busy && (
          <button type="button" className="link small ai-clear" onClick={() => setLines(null)}>
            Clear
          </button>
        )}
      </div>
      {needSignIn && (
        <div className="prompt-card">
          <p className="small">{needSignIn}</p>
          <div className="inline-row">
            <button type="button" className="btn btn-primary" onClick={onSignIn}>
              Sign in
            </button>
          </div>
        </div>
      )}
      {error && <p className="error small">{error}</p>}
      {lines && lines.length > 0 && <BankLines lines={lines} lists={lists} onSave={onSave} />}
    </>
  );
}
