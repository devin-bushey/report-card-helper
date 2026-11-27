import { useState, type ReactNode } from 'react';
import type { Student } from '../types';

interface Props {
  students: Student[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onAdd: (name: string) => void;
  hasComment: (studentId: string) => boolean;
  children?: ReactNode;
}

export default function StudentList({ students, selectedId, onSelect, onAdd, hasComment, children }: Props) {
  const [name, setName] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name);
    setName('');
  };

  return (
    <section className="panel students" aria-label="Students">
      <h2 className="panel-title">Students</h2>
      {students.length === 0 && <p className="muted small">Add your students to get started. First names are enough.</p>}
      <ul className="student-list">
        {students.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className={`student ${s.id === selectedId ? 'student-active' : ''}`}
              onClick={() => onSelect(s.id)}
            >
              <span className={`check ${hasComment(s.id) ? 'check-done' : ''}`} aria-hidden="true">
                {hasComment(s.id) ? '✓' : ''}
              </span>
              {s.name}
            </button>
          </li>
        ))}
      </ul>
      <form className="add-row" onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Student name" aria-label="New student name" />
        <button type="submit" className="btn">Add</button>
      </form>
      {children}
    </section>
  );
}
