import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MAX_NOTE_CHARS, NotSignedInError, polishSuggestions, shortenComment, TONES, type Tone } from '../ai';
import { appendLine, continueList, countWords, replaceOnce, toggleList } from '../text';
import { findLevel, LEVELS, type CommentList, type Level, type Status, type Student, type Subject } from '../types';
import AiSuggestions, { applyAll, type Suggestion } from './AiSuggestions';
import AskAi from './AskAi';
import { SuggestBankLines } from './BankLines';
import { loadAiToolsOpen, saveAiToolsOpen } from '../store';

const REVIEW_NOTE = 'Nothing changes until you accept it.';

export const COMMENT_BOX_ID = 'comment-box';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = IS_MAC ? '⌘' : 'Ctrl';
const ALT = IS_MAC ? '⌥' : 'Alt';

interface Props {
  student: Student;
  subject: Subject;
  comment: string;
  level: Level | undefined;
  status: Status;
  /** Done, but edited since. */
  changed: boolean;
  /** Opens Settings, where the teacher signs in. */
  onSignIn: () => void;
  aiStyle: string;
  /** This subject's comment bank sections, for saving AI lines. */
  lists: CommentList[];
  onSaveToBank: (listId: string | null, text: string) => void;
  onChange: (text: string) => void;
  onLevelChange: (level: Level | undefined) => void;
  onDoneChange: (done: boolean) => void;
  /** Marks done and goes to the next unfinished student. Missing when everyone else is done. */
  onDoneNext?: () => void;
  /** Goes to the next unfinished student. Missing when everyone else is done. */
  onNextUnfinished?: () => void;
  onCopy: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export default function CommentEditor({
  student, subject, comment, level, status, changed, onSignIn, aiStyle, lists, onSaveToBank,
  onChange, onLevelChange, onDoneChange, onDoneNext, onNextUnfinished, onCopy, onPrev, onNext,
}: Props) {
  const [aiBusy, setAiBusy] = useState<'polish' | 'shorten' | null>(null);
  /** Which tone chip is running, to show it busy. */
  const [busyTone, setBusyTone] = useState<Tone | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [suggestionsLabel, setSuggestionsLabel] = useState('');
  const [shortened, setShortened] = useState<string | null>(null);
  /** The comment before the first AI change (before) and right after the last one (after). */
  const [undo, setUndo] = useState<{ before: string; after: string } | null>(null);
  // Undo only shows while the comment is just as the AI left it. Typing, bank clicks or added
  // sentences hide it, so Undo never throws away other work.
  const canUndo = undo !== null && undo.after === comment;
  const [undoCount, setUndoCount] = useState(0);
  const [customOpen, setCustomOpen] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [toolsOpen, setToolsOpen] = useState(loadAiToolsOpen);

  const words = countWords(comment);
  const empty = !comment.trim();
  const done = status === 'done';

  const [needSignIn, setNeedSignIn] = useState<string | null>(null);

  const runAi = async (action: 'polish' | 'shorten', tone?: Tone) => {
    setNeedSignIn(null);
    setAiBusy(action);
    setBusyTone(tone ?? null);
    setAiError(null);
    setSuggestions(null);
    setShortened(null);
    const note = customOpen ? aiNote : '';
    const request = { comment, studentName: student.name, pronouns: student.pronouns, style: aiStyle, note };
    try {
      if (action === 'shorten') {
        setShortened(await shortenComment(request));
      } else {
        const edits = await polishSuggestions({ ...request, tone });
        setSuggestions(edits.map((e, id) => ({ ...e, id, status: 'pending' })));
        setSuggestionsLabel(tone ? TONES.find((t) => t.id === tone)!.label : note.trim() ? 'Your request' : '');
      }
    } catch (err) {
      if (err instanceof NotSignedInError) setNeedSignIn(err.message);
      else setAiError(err instanceof Error ? err.message : 'The AI request failed.');
    } finally {
      setAiBusy(null);
      setBusyTone(null);
    }
  };

  /** Uses AI text, keeping the first "before" so Undo can go all the way back. */
  const applyAiText = (text: string) => {
    setUndo((u) => ({ before: u && u.after === comment ? u.before : comment, after: text }));
    onChange(text);
  };

  const setStatus = (ids: number[], status: Suggestion['status']) =>
    setSuggestions((list) => list?.map((s) => (ids.includes(s.id) ? { ...s, status } : s)) ?? null);

  const acceptEdit = (id: number) => {
    const s = suggestions?.find((x) => x.id === id);
    const next = s && replaceOnce(comment, s.from, s.to);
    if (next == null) return;
    applyAiText(next);
    setStatus([id], 'accepted');
  };

  const acceptAll = () => {
    if (!suggestions) return;
    const { text, used } = applyAll(comment, suggestions);
    if (!used.length) return;
    applyAiText(text);
    setStatus(used, 'accepted');
  };

  const acceptShortened = () => {
    if (shortened === null) return;
    applyAiText(shortened);
    setShortened(null);
  };

  /** Selects a sentence in the comment box. */
  const findInBox = (text: string) => {
    const box = document.getElementById(COMMENT_BOX_ID) as HTMLTextAreaElement | null;
    const i = comment.indexOf(text);
    if (!box || i < 0) return;
    box.focus();
    box.setSelectionRange(i, i + text.length);
  };


  /** Applies a list change right away (so fast typing can't race it), then restores the selection. */
  const applyAndSelect = (box: HTMLTextAreaElement, text: string, start: number, end = start) => {
    flushSync(() => onChange(text));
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

  const undoAi = () => {
    if (!canUndo) return;
    onChange(undo.before);
    setUndo(null);
    setUndoCount((n) => n + 1);
    // The changes that were used can be used again.
    setSuggestions((list) => list?.map((s) => (s.status === 'accepted' ? { ...s, status: 'pending' } : s)) ?? null);
  };

  // The box grows with the comment, up to a limit set in CSS, so long comments need less scrolling.
  // Once the teacher drags the corner to resize it, their height wins.
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const manualHeight = useRef(false);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || manualHeight.current) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 2}px`;
  }, [comment]);
  // Grabbing the resize handle in the bottom right corner lifts the size limits.
  const onBoxPointerDown = (e: React.PointerEvent<HTMLTextAreaElement>) => {
    const box = e.currentTarget;
    const rect = box.getBoundingClientRect();
    if (manualHeight.current || rect.bottom - e.clientY > 20 || rect.right - e.clientX > 20) return;
    box.style.height = `${box.offsetHeight}px`;
    manualHeight.current = true;
    box.classList.add('comment-box-manual');
  };

  const levelLabel = subject.graded ? findLevel(level)?.label ?? '' : '';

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
        ref={boxRef}
        className="comment-box"
        lang="en-CA"
        spellCheck
        value={comment}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onBoxKeyDown}
        onPointerDown={onBoxPointerDown}
        placeholder="Click lines on the right to build the comment, or type here."
        aria-label={`${subject.name} comment for ${student.name}`}
      />

      {changed && (
        <p className="changed-note small" role="status">
          <span>Changed since you marked it done. Copy it again if it's already in the report card.</span>
          <button type="button" className="btn btn-quiet btn-small" onClick={() => onDoneChange(true)}>
            OK
          </button>
        </p>
      )}

      <div className="editor-foot">
        <div className="foot-left">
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
          <span className="count">{words} {words === 1 ? 'word' : 'words'}</span>
        </div>
        <div className="actions">
          {canUndo && (
            <button type="button" className="btn btn-quiet" onClick={undoAi} title="Go back to before the AI changes">
              Undo
            </button>
          )}
          <button
            type="button"
            className={`done-toggle ${done ? 'done-toggle-on' : ''}`}
            onClick={() => onDoneChange(!done)}
            aria-pressed={done}
            title={done ? 'Click to mark as not done' : 'Copying also marks it done'}
          >
            {done ? '✓ Done' : 'Mark done'}
          </button>
          <button type="button" className="btn" onClick={onCopy} disabled={empty} title={`${MOD}+Enter copies and goes to the next student`}>
            Copy
          </button>
          {!done && onDoneNext && (
            <button type="button" className="btn btn-primary" onClick={onDoneNext} title={`Mark done without copying, then go to the next student (${ALT}+Enter)`}>
              Done &amp; next →
            </button>
          )}
          {done && onNextUnfinished && (
            <button type="button" className="btn btn-primary" onClick={onNextUnfinished} title="Go to the next student who isn't done">
              Next →
            </button>
          )}
        </div>
      </div>

      <div className="ai-panel">
        <div className="ai-row">
          <span className="ai-row-label">Ask</span>
          <div className="ai-row-body">
            <AskAi
              studentName={student.name}
              pronouns={student.pronouns}
              subjectName={subject.name}
              levelLabel={levelLabel}
              comment={comment}
              aiStyle={aiStyle}
              lists={lists}
              onSaveToBank={onSaveToBank}
              onAdd={(sentence) => onChange(appendLine(comment, sentence))}
              onUseAiText={applyAiText}
              onFind={findInBox}
              undoCount={undoCount}
              onSignIn={onSignIn}
            />
          </div>
        </div>

        <button
          type="button"
          className="ai-group-toggle"
          onClick={() => {
            setToolsOpen(!toolsOpen);
            saveAiToolsOpen(!toolsOpen);
          }}
          aria-expanded={toolsOpen}
          aria-controls="ai-tools-group"
        >
          <span className="ai-group-arrow" aria-hidden="true">{toolsOpen ? '▾' : '▸'}</span>
          <span>More tools</span>
          {!toolsOpen && <span className="ai-group-hint">Polish, shorten, tone, bank lines</span>}
        </button>
        {/* Hidden, not removed, so results stay while closed. */}
        <div id="ai-tools-group" className="ai-group" hidden={!toolsOpen}>
          <div className="ai-row">
            <span className="ai-row-label">Improve</span>
            <div className="ai-row-body">
              <div className="ai-tools">
                <button type="button" className="btn btn-small" onClick={() => runAi('polish')} disabled={empty || aiBusy !== null} title={`Suggests fixes right away. ${REVIEW_NOTE}`}>
                  {aiBusy === 'polish' && !busyTone ? 'Polishing…' : '✨ Polish'}
                </button>
                <button type="button" className="btn btn-small" onClick={() => runAi('shorten')} disabled={empty || aiBusy !== null} title={`Writes a shorter version right away. ${REVIEW_NOTE}`}>
                  {aiBusy === 'shorten' ? 'Shortening…' : 'Shorten'}
                </button>
                <span className="ai-divider" aria-hidden="true" />
                <span className="ai-lead">Tone</span>
                <div className="chips" role="group" aria-label="Polish with a tone">
                  {TONES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`chip ${busyTone === t.id ? 'chip-active' : ''}`}
                      onClick={() => runAi('polish', t.id)}
                      disabled={empty || aiBusy !== null}
                      title={`Polish now so it sounds ${t.label.toLowerCase()}. ${REVIEW_NOTE}`}
                    >
                      {busyTone === t.id && <span className="spinner" aria-hidden="true" />}
                      {t.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`chip ${customOpen ? 'chip-active' : ''}`}
                    onClick={() => setCustomOpen(!customOpen)}
                    aria-expanded={customOpen}
                    title="Type your own request for Polish and Shorten"
                  >
                    Custom…
                  </button>
                </div>
              </div>

              {customOpen && (
                <form
                  className="ai-note"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!empty && aiBusy === null) runAi('polish');
                  }}
                >
                  <div className="inline-row">
                    <input
                      value={aiNote}
                      onChange={(e) => setAiNote(e.target.value)}
                      maxLength={MAX_NOTE_CHARS}
                      placeholder="Your request, e.g. mention the reading goal"
                      aria-label="Your request for Polish and Shorten"
                      autoFocus
                    />
                    <button type="submit" className="btn btn-small" disabled={empty || aiBusy !== null || !aiNote.trim()}>
                      Polish
                    </button>
                  </div>
                  <p className="muted small">Also used by Shorten while open. {student.name}'s name is hidden from the AI; other names are not.</p>
                </form>
              )}

              {needSignIn && (
                <div className="prompt-card">
                  <p className="small">{needSignIn} Signing in also saves your work to the cloud.</p>
                  <div className="inline-row">
                    <button type="button" className="btn btn-primary" onClick={onSignIn}>
                      Sign in
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={() => setNeedSignIn(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {aiBusy && (
                <p className="ai-status small" role="status">
                  <span className="spinner" aria-hidden="true" />
                  {aiBusy === 'shorten' ? 'Shortening' : busyTone ? `Polishing to sound ${TONES.find((t) => t.id === busyTone)!.label.toLowerCase()}` : 'Polishing'}
                  … {REVIEW_NOTE}
                </p>
              )}

              {aiError && <p className="error small">{aiError}</p>}

              {suggestions && (
                <AiSuggestions
                  suggestions={suggestions}
                  label={suggestionsLabel}
                  comment={comment}
                  onFind={findInBox}
                  onAccept={acceptEdit}
                  onReject={(id) => setStatus([id], 'rejected')}
                  onAcceptAll={acceptAll}
                  onClose={() => setSuggestions(null)}
                />
              )}

              {shortened !== null && (
                <div className="suggestion">
                  <div className="suggestion-head">
                    <strong>Shorter version</strong>
                    <span className="count">
                      {countWords(shortened)} words, was {words}
                    </span>
                  </div>
                  <p className="suggestion-text">{shortened}</p>
                  <div className="actions">
                    <button type="button" className="btn btn-primary" onClick={acceptShortened}>
                      ✓ Use this
                    </button>
                    <button type="button" className="btn" onClick={() => setShortened(null)}>
                      ✗ Keep mine
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="ai-row">
            <span className="ai-row-label">Bank</span>
            <div className="ai-row-body">
              <SuggestBankLines
                studentName={student.name}
                pronouns={student.pronouns}
                subjectName={subject.name}
                levelLabel={levelLabel}
                comment={comment}
                aiStyle={aiStyle}
                lists={lists}
                onSave={onSaveToBank}
                onSignIn={onSignIn}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
