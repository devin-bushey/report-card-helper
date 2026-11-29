import { useCallback, useEffect, useRef, useState } from 'react';
import ClassWriteUp from './components/ClassWriteUp';
import Welcome from './components/Welcome';
import CommentBank from './components/CommentBank';
import CommentEditor from './components/CommentEditor';
import { COMMENT_BOX_ID, focusCommentBox } from './components/CommentBox';
import Settings from './components/Settings';
import Credit from './components/Credit';
import SignInPage from './components/SignInPage';
import StudentList from './components/StudentList';
import SubjectTabs from './components/SubjectTabs';
import {
  STORAGE_KEY, forgetOldPasscode, getComment, hasSeenWelcome, markWelcomeSeen, getLevel, getStatus, isChangedSinceDone,
  loadData, markAllDone, parseData, requestPersistentStorage, saveBankLine, saveData, setComment, setDone, setLevel,
  studentsToMarkDone,
} from './store';
import { useCloudSync, type SyncStatus } from './useCloudSync';
import { addFromSection, fillSection, isLineUsed, removeFromSection } from './compose';
import { copyComment as copyFormatted } from './writeUp';
import { swapName } from './text';
import { swapPronouns } from './pronouns';
import { findLevel, type AppData, type Subject } from './types';

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [view, setView] = useState<'write' | 'settings'>('write');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>();
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const [saveError, setSaveError] = useState(false);
  const [toast, setToast] = useState<{ text: string; error: boolean; at: number } | null>(null);
  const [showWelcome, setShowWelcome] = useState(() => !hasSeenWelcome());

  const update = useCallback((fn: (d: AppData) => AppData) => setData(fn), []);

  const cloud = useCloudSync(data, setData);

  // Save on every change. The cloud copy follows a moment later.
  useEffect(() => {
    try {
      if (saveData(data)) cloud.changed();
      setSaveError(false);
    } catch (err) {
      console.error('Could not save', err);
      setSaveError(true);
    }
  }, [data]);

  // Keep tabs in sync if the app is open in more than one tab.
  useEffect(() => {
    requestPersistentStorage();
    forgetOldPasscode();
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

  // Once per sign-in, say where work goes.
  // Only after the sign-in page was shown, not on every reload.
  const sawSignIn = useRef(false);
  useEffect(() => {
    if (cloud.gate === 'signed-out' || cloud.gate === 'password') sawSignIn.current = true;
    if (cloud.gate === 'open' && sawSignIn.current) {
      sawSignIn.current = false;
      notify('Signed in. Your changes save automatically.');
    }
  }, [cloud.gate]);

  // Toasts when cloud saving starts, stops or recovers. The header shows the rest.
  const lastStatus = useRef<SyncStatus>(cloud.status);
  useEffect(() => {
    const before = lastStatus.current;
    lastStatus.current = cloud.status;
    if (before === cloud.status) return;
    if (cloud.status === 'offline') notify("You're offline. Changes are kept on this device until you reconnect.");
    else if (cloud.status === 'error' && before !== 'offline') {
      notify("Couldn't reach the cloud. Changes are kept on this device and will save when it's back.", true);
    } else if (cloud.status === 'saved' && (before === 'offline' || before === 'error')) {
      notify('Back online. All changes saved.');
    }
  }, [cloud.status]);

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
    // Copying into the report card means this comment is finished.
    markDone(thenNext, true);
  };

  /** Puts this comment in the next unfinished student's box with their name, then goes there. */
  const copyToNext = () => {
    if (!student || !subject || !upNext || !comment.trim()) return;
    const to = upNext;
    const text = swapPronouns(swapName(comment, student.name, to.name.trim()), student.pronouns, to.pronouns);
    update((d) => setComment(d, to.id, subject.id, text));
    setSelectedStudentId(to.id);
  };

  /** Marks the current comment done, optionally moves to the next unfinished student, and says so. */
  const markDone = (thenNext: boolean, copied = false) => {
    if (!student || !subject) return;
    const after = setDone(data, student.id, subject.id, true);
    update(() => after);
    const to = thenNext ? nextUnfinished(after) : undefined;
    if (to) setSelectedStudentId(to.id);

    if (celebrate(after, subject)) return;
    if (to) notify(`${copied ? 'Copied' : 'Done with'} ${student.name}. Now on ${to.name}.`);
    else if (copied) notify(`Copied ${student.name}'s comment.`);
  };

  /** Toasts when a change finishes this subject or every subject. Says whether it did. */
  const celebrate = (after: AppData, s: Subject) => {
    const classDone = doneIn(after, s) === after.students.length;
    const allDone = after.subjects.every((x) => doneIn(after, x) === after.students.length);
    const wasDone = doneIn(data, s) === data.students.length;
    if (allDone && !wasDone) notify('🎉 Every comment is done. Field trip complete!');
    else if (classDone && !wasDone) notify(`🚌 ${s.name} is done for the whole class. Next stop!`);
    else return false;
    return true;
  };

  /** Ticks off every written comment in this subject at once. */
  const markSubjectDone = () => {
    if (!subject) return;
    const marked = studentsToMarkDone(data, subject).length;
    if (!marked) return;
    const after = markAllDone(data, subject);
    update(() => after);
    if (celebrate(after, subject)) return;
    const left = after.students.length - doneIn(after, subject);
    notify(`Marked ${marked} done.` + (left ? ` ${left} still ${left === 1 ? 'has' : 'have'} nothing written.` : ''));
  };

  // Write view shortcuts: Alt+Up/Down changes student, Alt+Left/Right changes subject,
  // Ctrl/Cmd+Enter copies and moves on, Alt+Enter marks done and moves on.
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
      } else if (e.key === 'Enter' && e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        markDone(true);
        if (inBox) focusCommentBox();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (cloud.gate !== 'open') return <SignInPage step={cloud.gate} email={cloud.email} onSignOut={cloud.signOutHere} />;

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">
          <button type="button" onClick={() => setView('write')} title="Go to Write">
            <img src="/bus.svg" alt="" className="logo-bus" />
            Frizzle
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
        <SaveStatus status={cloud.status} />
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

      {cloud.conflict && (
        <div className="banner banner-conflict">
          <span>
            This device and the cloud both have changes. The cloud copy was saved{' '}
            {new Date(cloud.conflict.updatedAt).toLocaleString()}. Which one do you want to keep?
          </span>
          <span className="banner-actions">
            <button type="button" className="btn" onClick={() => {
                cloud.resolve('cloud');
                notify('Using the cloud copy. The copy from this device was kept as a backup in this browser.');
              }}>
              Use the cloud copy
            </button>
            <button type="button" className="btn" onClick={() => {
                cloud.resolve('device');
                notify("Keeping this device's copy. It's saving to the cloud now.");
              }}>
              Keep this device's
            </button>
          </span>
        </div>
      )}

      {view === 'settings' ? (
        <main className="main">
          <Settings
            data={data}
            update={update}
            email={cloud.email}
            onSignOut={cloud.signOutHere}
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
                changed={(id) => isChangedSinceDone(data, id, subject.id)}
                onDoneChange={(id, done) => update((d) => setDone(d, id, subject.id, done))}
                doneCount={doneCount(subject)}
                subjectName={subject.name}
                toMarkCount={studentsToMarkDone(data, subject).length}
                onMarkAllDone={markSubjectDone}
                levelCode={(id) => (subject.graded ? findLevel(getLevel(data, id, subject.id))?.code : undefined)}
              >
                <ClassWriteUp data={data} />
              </StudentList>
              {student ? (
                <CommentEditor
                  key={`${student.id}:${subject.id}`}
                  student={student}
                  classmates={data.students}
                  subject={subject}
                  comment={comment}
                  level={getLevel(data, student.id, subject.id)}
                  onSignIn={() => setView('settings')}
                  aiStyle={data.settings.aiStyle}
                  lists={subjectLists}
                  onSaveToBank={(listId, text) => update((d) => saveBankLine(d, subject.id, listId, text))}
                  onChange={setCurrentComment}
                  status={getStatus(data, student.id, subject)}
                  changed={isChangedSinceDone(data, student.id, subject.id)}
                  onDoneChange={(done) => update((d) => setDone(d, student.id, subject.id, done))}
                  onDoneNext={upNext ? () => markDone(true) : undefined}
                  onNextUnfinished={upNext ? () => setSelectedStudentId(upNext.id) : undefined}
                  copyTarget={upNext && { name: upNext.name, hasComment: !!getComment(data, upNext.id, subject.id).trim() }}
                  onCopyToNext={copyToNext}
                  onLevelChange={(level) => update((d) => setLevel(d, student.id, subject.id, level))}
                  onCopy={() => copyComment(false)}
                  onPrev={prevStudent ? () => setSelectedStudentId(prevStudent.id) : undefined}
                  onNext={nextStudent ? () => setSelectedStudentId(nextStudent.id) : undefined}
                />
              ) : (
                <section className="panel editor empty">
                  <p className="muted">Add a student to start writing. The bus is waiting!</p>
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

      <footer className="footer">
        <Credit />
      </footer>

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

const SAVE_LABELS: Record<SyncStatus, string> = {
  off: '',
  'signed-out': '',
  syncing: 'Saving…',
  saved: '✓ All changes saved',
  offline: 'Offline: saved on this device',
  error: 'Not saved to the cloud yet',
  conflict: 'Choose a version above',
};

/** Shows that work saves by itself. Plain text, not a button. */
function SaveStatus({ status }: { status: SyncStatus }) {
  if (!SAVE_LABELS[status]) return null;
  const warn = status === 'offline' || status === 'error' || status === 'conflict';
  return (
    <span
      className={`sync ${warn ? 'sync-warn' : ''}`}
      role="status"
      title="Changes save automatically as you work, to this device and to the cloud."
    >
      {SAVE_LABELS[status]}
    </span>
  );
}
