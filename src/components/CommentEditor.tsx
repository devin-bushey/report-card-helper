import { useEffect, useState } from 'react';
import { askAi, MAX_NOTE_CHARS, type AiAction } from '../ai';
import type { Student, Subject } from '../types';

interface Props {
  student: Student;
  subject: Subject;
  comment: string;
  charLimit: number;
  passcode: string;
  aiStyle: string;
  onChange: (text: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export default function CommentEditor({ student, subject, comment, charLimit, passcode, aiStyle, onChange, onPrev, onNext }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [aiBusy, setAiBusy] = useState<AiAction | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [undoText, setUndoText] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const length = comment.trim().length;
  const over = length > charLimit;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(comment.trim());
      setCopyError(false);
      setCopied(true);
    } catch {
      setCopyError(true);
    }
  };

  const runAi = async (action: AiAction) => {
    if (!passcode) {
      setAiError('Add the AI passcode in Settings first.');
      return;
    }
    setAiBusy(action);
    setAiError(null);
    setSuggestion(null);
    try {
      const text = await askAi({
        action,
        comment,
        studentName: student.name,
        pronouns: student.pronouns,
        charLimit,
        passcode,
        style: aiStyle,
        note: aiNote,
      });
      setSuggestion(text);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'The AI request failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const acceptSuggestion = () => {
    if (suggestion === null) return;
    setUndoText(comment);
    onChange(suggestion);
    setSuggestion(null);
    // The request was for this one rewrite.
    setAiNote('');
  };

  const undo = () => {
    if (undoText === null) return;
    onChange(undoText);
    setUndoText(null);
  };

  return (
    <section className="panel editor">
      <div className="editor-head">
        <button type="button" className="btn btn-quiet" onClick={onPrev} disabled={!onPrev} aria-label="Previous student">
          ←
        </button>
        <h2 className="panel-title editor-title">
          {student.name} <span className="muted">· {subject.name}</span>
        </h2>
        <button type="button" className="btn btn-quiet" onClick={onNext} disabled={!onNext} aria-label="Next student">
          →
        </button>
      </div>

      <textarea
        className="comment-box"
        lang="en-CA"
        spellCheck
        value={comment}
        onChange={(e) => {
          onChange(e.target.value);
          setUndoText(null);
        }}
        placeholder="Click lines on the right to build the comment, or type here."
        aria-label={`${subject.name} comment for ${student.name}`}
      />

      <div className="editor-foot">
        <span className={`count ${over ? 'count-over' : ''}`}>
          {length} / {charLimit} characters{over ? ` (${length - charLimit} over)` : ''}
        </span>
        <div className="actions">
          {undoText !== null && (
            <button type="button" className="btn btn-quiet" onClick={undo}>
              Undo
            </button>
          )}
          <button type="button" className="btn" onClick={() => runAi('polish')} disabled={!comment.trim() || aiBusy !== null}>
            {aiBusy === 'polish' ? 'Polishing…' : '✨ Polish'}
          </button>
          <button type="button" className="btn" onClick={() => runAi('shorten')} disabled={!comment.trim() || aiBusy !== null}>
            {aiBusy === 'shorten' ? 'Shortening…' : 'Shorten'}
          </button>
          <button type="button" className="btn btn-primary" onClick={copy} disabled={!comment.trim()}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      <form
        className="ai-note"
        onSubmit={(e) => {
          e.preventDefault();
          if (comment.trim() && aiBusy === null) runAi('polish');
        }}
      >
        <input
          value={aiNote}
          onChange={(e) => setAiNote(e.target.value)}
          maxLength={MAX_NOTE_CHARS}
          placeholder="Optional: ask the AI to… e.g. make it more encouraging"
          aria-label="Extra request for the AI"
        />
        <p className="muted small">
          Used by Polish and Shorten. {student.name}'s name is hidden from the AI, but other names are not.
        </p>
      </form>

      {copyError && <p className="error small">Copy didn't work. Click in the box, press Ctrl+A then Ctrl+C.</p>}
      {aiError && <p className="error small">{aiError}</p>}

      {suggestion !== null && (
        <div className="suggestion">
          <div className="suggestion-head">
            <strong>AI suggestion</strong>
            <span className={`count ${suggestion.length > charLimit ? 'count-over' : ''}`}>
              {suggestion.length} / {charLimit}
            </span>
          </div>
          <p className="suggestion-text">{suggestion}</p>
          <div className="actions">
            <button type="button" className="btn btn-quiet" onClick={() => setSuggestion(null)}>
              Keep mine
            </button>
            <button type="button" className="btn btn-primary" onClick={acceptSuggestion}>
              Use this
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
