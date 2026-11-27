import { useState } from 'react';
import { addStudent, addStudents, namesToAdd } from '../store';
import { parseNames } from '../text';
import type { AppData, Student } from '../types';

interface Props {
  students: Student[];
  update: (fn: (d: AppData) => AppData) => void;
}

/** Name box that also takes a pasted class list, one name per line. */
export default function AddStudents({ students, update }: Props) {
  const [name, setName] = useState('');
  const [note, setNote] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    update((d) => addStudent(d, name));
    setName('');
    setNote(null);
  };

  // A text box drops line breaks on paste, so a pasted list is handled here.
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const names = parseNames(e.clipboardData.getData('text'));
    if (names.length < 2) return;
    e.preventDefault();
    const fresh = namesToAdd(students, names);
    update((d) => addStudents(d, fresh));
    const skipped = names.length - fresh.length;
    setNote(
      `Added ${fresh.length} ${fresh.length === 1 ? 'student' : 'students'}.` +
        (skipped ? ` Skipped ${skipped} already in the list.` : ''),
    );
  };

  return (
    <div className="add-students">
      <form className="add-row" onSubmit={submit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onPaste={onPaste}
          placeholder="Name, or paste a class list"
          aria-label="New student name"
        />
        <button type="submit" className="btn">
          Add
        </button>
      </form>
      {note && <p className="muted small add-note">{note}</p>}
    </div>
  );
}
