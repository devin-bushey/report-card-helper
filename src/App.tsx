import { useCallback, useEffect, useState } from 'react';
import ClassWriteUp from './components/ClassWriteUp';
import Welcome from './components/Welcome';
import CommentBank from './components/CommentBank';
import CommentEditor, { COMMENT_BOX_ID } from './components/CommentEditor';
import Settings from './components/Settings';
import StudentList from './components/StudentList';
import SubjectTabs from './components/SubjectTabs';
import {
  STORAGE_KEY, getComment, hasSeenWelcome, markWelcomeSeen, getLevel, getStatus, loadData, loadPasscode,
  parseData, requestPersistentStorage, saveData, savePasscode, setComment, setDone, setLevel,
} from './store';
import { addFromSection, fillSection, isLineUsed, removeFromSection } from './compose';
import { copyComment as copyFormatted } from './writeUp';
import { findLevel, type AppData, type Subject } from './types';

/** Puts the cursor back at the end of the comment box after it changes student. */
function focusCommentBox() {
  requestAnimationFrame(() => {
    const box = document.getElementById(COMMENT_BOX_ID) as HTMLTextAreaElement | null;
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length);
  });
}

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [view, setView] = useState<'write' | 'settings'>('write');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>();
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const [passcode, setPasscode] = useState(loadPasscode);
  const [saveError, setSaveError] = useState(false);
  const [toast, setToast] = useState<{ text: string; error: boolean; at: number } | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [showWelcome, setShowWelcome] = useState(() => !hasSeenWelcome());

  const update = useCallback((fn: (d: AppData) => AppData) => setData(fn), []);

  // Save on every change.
  useEffect(() => {
    try {
      saveData(data);
      setSaveError(false);
    } catch (err) {
      console.error('Could not save', err);
      setSaveError(true);
    }
  }, [data]);

  // Keep tabs in sync if the app is open in more than one tab.
  useEffect(() => {
    requestPersistentStorage();
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        setData(parseData(e.newValue));
      } catch {
        // Ignore a bad write from another tab.
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 5000 : 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const subject = data.subjects.find((s) => s.id === selectedSubjectId) ?? data.subjects[0];
  const studentIndex = Math.max(0, data.students.findIndex((s) => s.id === selectedStudentId));
  const student = data.students[studentIndex];
  const prevStudent = data.students[studentIndex - 1];
  const nextStudent = data.students[studentIndex + 1];
  const comment = student && subject ? getComment(data, student.id, subject.id) : '';

  const doneIn = (d: AppData, s: Subject) => d.students.filter((st) => getStatus(d, st.id, s) === 'done').length;
  const doneCount = (s: Subject) => doneIn(data, s);
  const totalDone = data.subjects.reduce((sum, s) => sum + doneIn(data, s), 0);
  const totalNeeded = data.subjects.length * data.students.length;

  /** The next student after the current one (wrapping) who isn't done with this subject. */
  const nextUnfinished = (d: AppData) => {
    if (!subject) return undefined;
    const n = d.students.length;
    for (let step = 1; step < n; step++) {
      const s = d.students[(studentIndex + step) % n];
      if (getStatus(d, s.id, subject) !== 'done') return s;
    }
    return undefined;
  };
  const upNext = nextUnfinished(data);

  const notify = (text: string, error = false) => setToast({ text, error, at: Date.now() });

  const setCurrentComment = (text: string) => {
    if (!student || !subject) return;
    update((d) => setComment(d, student.id, subject.id, text));
  };

  const subjectLists = subject ? data.lists.filter((l) => l.subjectId === subject.id) : [];

  /** Adds or removes a bank line, keeping the comment in section order. */
  const toggleLine = (listIndex: number, line: string) => {
    if (!student) return;
    const sections = subjectLists.map((l) => fillSection(l, student.name, student.pronouns));
    const kind = sections[listIndex].kind;
    setCurrentComment(
      isLineUsed(comment, kind, line)
        ? removeFromSection(comment, sections, listIndex, line)
        : addFromSection(comment, sections, listIndex, line),
    );
  };

  const copyComment = async (thenNext: boolean) => {
    if (!student || !comment.trim()) return;
    try {
      await copyFormatted(comment.trim());
    } catch {
      notify("Copy didn't work. Click in the box, select all, then copy.", true);
      return;
    }
    if (!subject) return;
    // Copying into the report card means this comment is finished.
    const after = setDone(data, student.id, subject.id, true);
    update(() => after);
    const to = thenNext ? nextUnfinished(after) : undefined;
    if (to) setSelectedStudentId(to.id);

    const classDone = doneIn(after, subject) === after.students.length;
    const allDone = after.subjects.every((s) => doneIn(after, s) === after.students.length);
    if (allDone) notify('🎉 Every comment is done. Great work!');
    else if (classDone) notify(`🎉 ${subject.name} is done for the whole class!`);
    else if (to) notify(`Copied ${student.name}. Now on ${to.name}.`);
    else notify(`Copied ${student.name}'s comment.`);
  };

  // Write view shortcuts: Alt+Up/Down changes student, Alt+Left/Right changes subject,
  // Ctrl/Cmd+Enter copies and moves on.
  useEffect(() => {
    if (view !== 'write') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const inBox = document.activeElement?.id === COMMENT_BOX_ID;
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const to = e.key === 'ArrowUp' ? prevStudent : nextStudent;
        if (!to) return;
        setSelectedStudentId(to.id);
        if (inBox) focusCommentBox();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        // Also stops Alt+Left acting as the browser's Back button on Windows.
        e.preventDefault();
        const i = data.subjects.findIndex((s) => s.id === subject?.id);
        const to = data.subjects[i + (e.key === 'ArrowLeft' ? -1 : 1)];
        if (!to) return;
        setSelectedSubjectId(to.id);
        if (inBox) focusCommentBox();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.altKey) {
        e.preventDefault();
        void copyComment(true).then(() => inBox && focusCommentBox());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pastComments =
    student && subject
      ? data.pastTerms
          .map((t) => ({
            id: t.id,
            name: t.name,
            text: t.comments[student.id]?.[subject.id]?.trim() ?? '',
            level: subject.graded ? t.levels[student.id]?.[subject.id] : undefined,
          }))
          .filter((t) => t.text || t.level)
      : [];

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">
          <button type="button" onClick={() => setView('write')} title="Go to Write">
            Report Card Helper
          </button>
        </h1>
        {totalNeeded > 0 && (
          <div className="overall" title="Comments done across every subject">
            <div className="overall-bar" aria-hidden="true">
              <div className="overall-fill" style={{ width: `${(totalDone / totalNeeded) * 100}%` }} />
            </div>
            <span>
              {totalDone} of {totalNeeded} done
            </span>
          </div>
        )}
        <nav className="views">
          <button type="button" className={`view ${view === 'write' ? 'view-active' : ''}`} onClick={() => setView('write')}>
            Write
          </button>
          <button type="button" className={`view ${view === 'settings' ? 'view-active' : ''}`} onClick={() => setView('settings')}>
            Settings
          </button>
          <button type="button" className="view" onClick={() => setShowWelcome(true)}>
            Help
          </button>
        </nav>
      </header>

      {saveError && (
        <div className="banner banner-error">Your changes could not be saved in this browser. Copy any comments you need now.</div>
      )}

      {view === 'settings' ? (
        <main className="main">
          <Settings
            data={data}
            update={update}
            passcode={passcode}
            onPasscodeChange={(code) => {
              setPasscode(code);
              savePasscode(code);
            }}
          />
        </main>
      ) : (
        <main className="main">
          <SubjectTabs
            subjects={data.subjects}
            selectedId={subject?.id}
            onSelect={setSelectedSubjectId}
            doneCount={doneCount}
            studentCount={data.students.length}
          />
          {subject ? (
            <div className="workspace">
              <StudentList
                students={data.students}
                selectedId={student?.id}
                onSelect={setSelectedStudentId}
                update={update}
                status={(id) => getStatus(data, id, subject)}
                doneCount={doneCount(subject)}
                levelCode={(id) => (subject.graded ? findLevel(getLevel(data, id, subject.id))?.code : undefined)}
              >
                <ClassWriteUp data={data} />
              </StudentList>
              {student ? (
                <CommentEditor
                  key={`${student.id}:${subject.id}`}
                  student={student}
                  subject={subject}
                  comment={comment}
                  level={getLevel(data, student.id, subject.id)}
                  pastComments={pastComments}
                  showPast={showPast}
                  charLimit={data.settings.charLimit}
                  passcode={passcode}
                  onPasscodeChange={(code) => {
                    setPasscode(code);
                    savePasscode(code);
                  }}
                  aiStyle={data.settings.aiStyle}
                  onChange={setCurrentComment}
                  status={getStatus(data, student.id, subject)}
                  onDoneChange={(done) => update((d) => setDone(d, student.id, subject.id, done))}
                  onLevelChange={(level) => update((d) => setLevel(d, student.id, subject.id, level))}
                  onShowPastChange={setShowPast}
                  onCopy={() => copyComment(false)}
                  onCopyNext={upNext ? () => copyComment(true) : undefined}
                  onPrev={prevStudent ? () => setSelectedStudentId(prevStudent.id) : undefined}
                  onNext={nextStudent ? () => setSelectedStudentId(nextStudent.id) : undefined}
                />
              ) : (
                <section className="panel editor empty">
                  <p className="muted">Add a student to start writing.</p>
                </section>
              )}
              <CommentBank
                subjectId={subject.id}
                lists={subjectLists}
                studentName={student?.name}
                pronouns={student?.pronouns}
                comment={comment}
                onToggleLine={toggleLine}
                update={update}
              />
            </div>
          ) : (
            <p className="muted">No subjects yet. Add one in Settings.</p>
          )}
        </main>
      )}

      {showWelcome && (
        <Welcome
          onClose={() => {
            markWelcomeSeen();
            setShowWelcome(false);
          }}
        />
      )}

      <div className="toast-wrap" role="status" aria-live="polite">
        {toast && <div className={`toast ${toast.error ? 'toast-error' : ''}`}>{toast.text}</div>}
      </div>
    </div>
  );
}
