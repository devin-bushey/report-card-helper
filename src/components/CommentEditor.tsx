import { useState } from 'react';
import { flushSync } from 'react-dom';
import { askAi, MAX_NOTE_CHARS, WrongPasscodeError, type AiAction } from '../ai';
import { continueList, toggleList } from '../text';
import { LEVELS, findLevel, type Level, type Status, type Student, type Subject } from '../types';

export const COMMENT_BOX_ID = 'comment-box';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = IS_MAC ? '⌘' : 'Ctrl';
const ALT = IS_MAC ? '⌥' : 'Alt';

export interface PastComment {
  id: string;
  name: string;
  text: string;
  level?: Level;
}

interface Props {
  student: Student;
  subject: Subject;
  comment: string;
  level: Level | undefined;
  status: Status;
  /** This student's comments for this subject from earlier terms, newest first. */
  pastComments: PastComment[];
  showPast: boolean;
  charLimit: number;
  passcode: string;
  onPasscodeChange: (code: string) => void;
  aiStyle: string;
  onChange: (text: string) => void;
  onLevelChange: (level: Level | undefined) => void;
  onDoneChange: (done: boolean) => void;
  onShowPastChange: (open: boolean) => void;
  onCopy: () => void;
  onCopyNext?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export default function CommentEditor({
  student, subject, comment, level, status, pastComments, showPast, charLimit, passcode, onPasscodeChange, aiStyle,
  onChange, onLevelChange, onDoneChange, onShowPastChange, onCopy, onCopyNext, onPrev, onNext,
}: Props) {
  const [aiBusy, setAiBusy] = useState<AiAction | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [undoText, setUndoText] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState('');

  const length = comment.trim().length;
  const over = length > charLimit;
  const empty = !comment.trim();
  const done = status === 'done';

  // Asks for the passcode in place, then runs the action that needed it.
  const [askCode, setAskCode] = useState<{ action: AiAction; wrong: boolean } | null>(null);
  const [codeInput, setCodeInput] = useState('');

  const runAi = async (action: AiAction, code = passcode) => {
    if (!code) {
      setAskCode({ action, wrong: false });
      return;
    }
    setAskCode(null);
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
        passcode: code,
        style: aiStyle,
        note: aiNote,
      });
      setSuggestion(text);
    } catch (err) {
      if (err instanceof WrongPasscodeError) {
        setAskCode({ action, wrong: true });
        setCodeInput('');
      } else setAiError(err instanceof Error ? err.message : 'The AI request failed.');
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

  // Typing edits clear the AI undo, the same as before.
  const edit = (text: string) => {
    onChange(text);
    setUndoText(null);
  };

  /** Applies a list change right away (so fast typing can't race it), then restores the selection. */
  const applyAndSelect = (box: HTMLTextAreaElement, text: string, start: number, end = start) => {
    flushSync(() => edit(text));
    box.focus();
    box.setSelectionRange(start, end);
  };

  const onBoxKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    const box = e.currentTarget;
    if (box.selectionStart !== box.selectionEnd) return;
    const next = continueList(box.value, box.selectionStart);
    if (!next) return;
    e.preventDefault();
    applyAndSelect(box, next.text, next.caret);
  };

  const toggleListOnSelection = () => {
    const box = document.getElementById(COMMENT_BOX_ID) as HTMLTextAreaElement | null;
    if (!box) return;
    const hadSelection = box.selectionStart !== box.selectionEnd;
    const next = toggleList(box.value, box.selectionStart, box.selectionEnd);
    // With text selected, keep the changed lines selected. Otherwise put the cursor at the end of the line.
    applyAndSelect(box, next.text, hadSelection ? next.start : next.end, next.end);
  };

  const undo = () => {
    if (undoText === null) return;
    onChange(undoText);
    setUndoText(null);
  };

  return (
    <section className="panel editor">
      <div className="editor-head">
        <button type="button" className="btn btn-quiet" onClick={onPrev} disabled={!onPrev} aria-label="Previous student" title={`${ALT}+↑`}>
          ←
        </button>
        <h2 className="panel-title editor-title">
          {student.name} <span className="muted">· {subject.name}</span>
        </h2>
        <button type="button" className="btn btn-quiet" onClick={onNext} disabled={!onNext} aria-label="Next student" title={`${ALT}+↓`}>
          →
        </button>
      </div>

      {subject.graded && (
        <div className="levels" role="radiogroup" aria-label="Proficiency level">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={level === l.id}
              className={`level ${level === l.id ? 'level-active' : ''}`}
              title={level === l.id ? 'Click again to clear' : l.label}
              onClick={() => onLevelChange(level === l.id ? undefined : l.id)}
            >
              {l.id === 'ie' ? l.code : l.label}
            </button>
          ))}
        </div>
      )}

      <textarea
        id={COMMENT_BOX_ID}
        className="comment-box"
        lang="en-CA"
        spellCheck
        value={comment}
        onChange={(e) => edit(e.target.value)}
        onKeyDown={onBoxKeyDown}
        placeholder="Click lines on the right to build the comment, or type here."
        aria-label={`${subject.name} comment for ${student.name}`}
      />

      <div className="count-bar" aria-hidden="true">
        <div className={`count-bar-fill ${over ? 'count-bar-over' : ''}`} style={{ width: `${Math.min(100, (length / charLimit) * 100)}%` }} />
      </div>

      <div className="editor-foot">
        <div className="foot-left">
          <button
            type="button"
            className={`done-toggle ${done ? 'done-toggle-on' : ''}`}
            onClick={() => onDoneChange(!done)}
            aria-pressed={done}
            title={done ? 'Click to mark as not done' : 'Copying also marks it done'}
          >
            {done ? '✓ Done' : 'Mark done'}
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            // Keep the text selection in the box when clicking.
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleListOnSelection}
            title="Turn the selected lines into a bulleted list, or back"
          >
            • List
          </button>
          <span className={`count ${over ? 'count-over' : ''}`}>
            {length} / {charLimit}
            {over ? ` (${length - charLimit} over)` : ''}
          </span>
        </div>
        <div className="actions">
          {undoText !== null && (
            <button type="button" className="btn btn-quiet" onClick={undo}>
              Undo
            </button>
          )}
          <button type="button" className="btn" onClick={() => runAi('polish')} disabled={empty || aiBusy !== null}>
            {aiBusy === 'polish' ? 'Polishing…' : '✨ Polish'}
          </button>
          <button type="button" className="btn" onClick={() => runAi('shorten')} disabled={empty || aiBusy !== null}>
            {aiBusy === 'shorten' ? 'Shortening…' : 'Shorten'}
          </button>
          <button type="button" className={`btn ${onCopyNext ? '' : 'btn-primary'}`} onClick={onCopy} disabled={empty}>
            Copy
          </button>
          {onCopyNext && (
            <button type="button" className="btn btn-primary" onClick={onCopyNext} disabled={empty} title={`${MOD}+Enter`}>
              Copy &amp; next →
            </button>
          )}
        </div>
      </div>

      <form
        className="ai-note"
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty && aiBusy === null) runAi('polish');
        }}
      >
        <input
          value={aiNote}
          onChange={(e) => setAiNote(e.target.value)}
          maxLength={MAX_NOTE_CHARS}
          placeholder="Optional request for Polish or Shorten, e.g. make it more encouraging"
          aria-label="Extra request for the AI"
        />
        {aiNote.trim() && (
          <p className="muted small">{student.name}'s name is hidden from the AI, but other names are not.</p>
        )}
      </form>

      {askCode && (
        <form
          className="passcode-card"
          onSubmit={(e) => {
            e.preventDefault();
            const code = codeInput.trim();
            if (!code) return;
            onPasscodeChange(code);
            void runAi(askCode.action, code);
          }}
        >
          <p className="small">
            {askCode.wrong
              ? "That passcode didn't work. Try again."
              : 'Enter the AI passcode to use Polish and Shorten. You only need to do this once.'}
          </p>
          <div className="passcode-row">
            <input
              type="password"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Passcode"
              aria-label="AI passcode"
              autoComplete="off"
              autoFocus
            />
            <button type="submit" className="btn btn-primary" disabled={!codeInput.trim()}>
              Save and {askCode.action === 'polish' ? 'polish' : 'shorten'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setAskCode(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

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

      {pastComments.length > 0 && (
        <details className="past" open={showPast} onToggle={(e) => onShowPastChange(e.currentTarget.open)}>
          <summary>{pastComments.length === 1 ? `${pastComments[0].name} comment` : 'Earlier terms'}</summary>
          {pastComments.map((t) => (
            <div key={t.id} className="past-term">
              <p className="past-head">
                <strong>{t.name}</strong>
                {t.level && <span className="level-code">{findLevel(t.level)?.label}</span>}
              </p>
              {t.text ? <p className="past-text">{t.text}</p> : <p className="muted small">No comment.</p>}
            </div>
          ))}
        </details>
      )}

      <p className="muted small shortcuts">
        <kbd>{MOD}</kbd> <kbd>Enter</kbd> copy and go to next · <kbd>{ALT}</kbd> <kbd>↑</kbd> <kbd>↓</kbd> change student · <kbd>{ALT}</kbd> <kbd>←</kbd> <kbd>→</kbd> change subject
      </p>
    </section>
  );
}
