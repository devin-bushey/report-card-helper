import { useCallback, useEffect, useState } from 'react';
import ClassWriteUp from './components/ClassWriteUp';
import CommentBank from './components/CommentBank';
import CommentEditor from './components/CommentEditor';
import Settings from './components/Settings';
import StudentList from './components/StudentList';
import SubjectTabs from './components/SubjectTabs';
import {
  STORAGE_KEY, addStudent, getComment, loadData, loadPasscode,
  parseData, requestPersistentStorage, saveData, savePasscode, setComment,
} from './store';
import { appendLine, isUsed, removeLine } from './text';
import type { AppData } from './types';

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [view, setView] = useState<'write' | 'settings'>('write');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>();
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const [passcode, setPasscode] = useState(loadPasscode);
  const [saveError, setSaveError] = useState(false);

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

  const subject = data.subjects.find((s) => s.id === selectedSubjectId) ?? data.subjects[0];
  const studentIndex = Math.max(0, data.students.findIndex((s) => s.id === selectedStudentId));
  const student = data.students[studentIndex];
  const comment = student && subject ? getComment(data, student.id, subject.id) : '';

  const doneCount = (subjectId: string) =>
    data.students.filter((s) => getComment(data, s.id, subjectId).trim()).length;

  const setCurrentComment = (text: string) => {
    if (!student || !subject) return;
    update((d) => setComment(d, student.id, subject.id, text));
  };

  const toggleLine = (filledLine: string) => {
    setCurrentComment(isUsed(comment, filledLine) ? removeLine(comment, filledLine) : appendLine(comment, filledLine));
  };

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">Report Card Helper</h1>
        <nav className="views">
          <button type="button" className={`view ${view === 'write' ? 'view-active' : ''}`} onClick={() => setView('write')}>
            Write
          </button>
          <button type="button" className={`view ${view === 'settings' ? 'view-active' : ''}`} onClick={() => setView('settings')}>
            Settings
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
                onAdd={(name) => update((d) => addStudent(d, name))}
                hasComment={(id) => getComment(data, id, subject.id).trim().length > 0}
              >
                <ClassWriteUp data={data} />
              </StudentList>
              {student ? (
                <CommentEditor
                  key={`${student.id}:${subject.id}`}
                  student={student}
                  subject={subject}
                  comment={comment}
                  charLimit={data.settings.charLimit}
                  passcode={passcode}
                  aiStyle={data.settings.aiStyle}
                  onChange={setCurrentComment}
                  onPrev={studentIndex > 0 ? () => setSelectedStudentId(data.students[studentIndex - 1].id) : undefined}
                  onNext={
                    studentIndex < data.students.length - 1 ? () => setSelectedStudentId(data.students[studentIndex + 1].id) : undefined
                  }
                />
              ) : (
                <section className="panel editor empty">
                  <p className="muted">Add a student on the left to start writing.</p>
                </section>
              )}
              <CommentBank
                subjectId={subject.id}
                links={subject.links ?? []}
                lists={data.lists.filter((l) => l.subjectId === subject.id)}
                studentName={student?.name}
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
    </div>
  );
}
