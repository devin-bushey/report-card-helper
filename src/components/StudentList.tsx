import type { ReactNode } from 'react';
import type { AppData, Status, Student } from '../types';
import AddStudents from './AddStudents';
import ConfirmButton from './ConfirmButton';

const STATUS_LABEL: Record<Status, string> = { empty: 'Not started', started: 'Started', done: 'Done' };
const STATUS_MARK: Record<Status, string> = { empty: '○', started: '◐', done: '✓' };

interface Props {
  students: Student[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  update: (fn: (d: AppData) => AppData) => void;
  status: (studentId: string) => Status;
  /** Done, but edited since. */
  changed: (studentId: string) => boolean;
  onDoneChange: (studentId: string, done: boolean) => void;
  doneCount: number;
  /** Short level code for this subject, e.g. "PRF". */
  levelCode: (studentId: string) => string | undefined;
  subjectName: string;
  /** Written comments not yet marked done, or changed since. */
  toMarkCount: number;
  onMarkAllDone: () => void;
  children?: ReactNode;
}

export default function StudentList({
  students, selectedId, onSelect, update, status, changed, onDoneChange, doneCount, levelCode, subjectName, toMarkCount, onMarkAllDone, children,
}: Props) {
  return (
    <section className={`panel students ${students.length > 0 ? 'has-students' : ''}`} aria-label="Students">
      <h2 className="panel-title">Students</h2>
      {students.length === 0 && <p className="muted small">Add your students to get started. First names are enough.</p>}

      {/* Shown instead of the list in narrower windows. */}
      {students.length > 0 && (
        <select className="student-picker" value={selectedId} onChange={(e) => onSelect(e.target.value)} aria-label="Student">
          {students.map((s) => {
            const code = levelCode(s.id);
            return (
              <option key={s.id} value={s.id}>
                {`${STATUS_MARK[status(s.id)]} ${s.name}${code ? ` · ${code}` : ''}${changed(s.id) ? ' (changed)' : ''}`}
              </option>
            );
          })}
        </select>
      )}

      {students.length > 0 && (
        <p className="students-progress small">
          <strong>{doneCount}</strong> of {students.length} done
        </p>
      )}

      <ul className="student-list">
        {students.map((s) => {
          const st = status(s.id);
          const edited = changed(s.id);
          const label = edited ? 'Done, changed since' : STATUS_LABEL[st];
          return (
            <li key={s.id} className="student-row">
              <button
                type="button"
                className={`student ${s.id === selectedId ? 'student-active' : ''}`}
                onClick={() => onSelect(s.id)}
              >
                {s.name}
                <span className="level-code">{levelCode(s.id)}</span>
              </button>
              {/* Click the dot to tick a student off. Nothing to tick until something is written. */}
              {st === 'empty' ? (
                <span className="status status-empty" title={label} aria-label={label} />
              ) : (
                <button
                  type="button"
                  className={`status status-${st} ${edited ? 'status-changed' : ''}`}
                  onClick={() => onDoneChange(s.id, st !== 'done')}
                  aria-pressed={st === 'done'}
                  aria-label={`${s.name}: ${label}. Mark ${st === 'done' ? 'not done' : 'done'}`}
                  title={`${label}. Click to mark ${st === 'done' ? 'not done' : 'done'}`}
                >
                  {st === 'done' ? '✓' : ''}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {toMarkCount > 0 && (
        <ConfirmButton
          className="btn btn-quiet btn-small mark-all-done"
          label={`✓ Mark ${toMarkCount} done`}
          confirmLabel={`Click again to mark ${toMarkCount} done`}
          title={`Mark every written ${subjectName} comment as done`}
          onConfirm={onMarkAllDone}
        />
      )}
      <AddStudents students={students} update={update} />
      {children}
    </section>
  );
}
