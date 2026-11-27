import { useState } from 'react';
import {
  addStudent, addSubject, clearComments, moveSubject,
  removeStudent, removeSubject, renameSubject, setAiStyle, setCharLimit, updateStudent,
} from '../store';
import { MAX_STYLE_CHARS } from '../ai';
import { DEFAULT_AI_STYLE } from '../seed';
import type { AppData, Pronouns } from '../types';
import ConfirmButton from './ConfirmButton';

interface Props {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  passcode: string;
  onPasscodeChange: (code: string) => void;
}

export default function Settings({ data, update, passcode, onPasscodeChange }: Props) {
  const [newStudent, setNewStudent] = useState('');
  const [newSubject, setNewSubject] = useState('');

  return (
    <div className="settings">
      <section className="panel">
        <h2 className="panel-title">Students</h2>
        <p className="muted small">Pronouns are only used when the AI rewrites a comment.</p>
        <ul className="settings-rows">
          {data.students.map((s) => (
            <li key={s.id} className="settings-row">
              <input
                value={s.name}
                onChange={(e) => update((d) => updateStudent(d, s.id, { name: e.target.value }))}
                aria-label="Student name"
              />
              <select
                value={s.pronouns}
                onChange={(e) => update((d) => updateStudent(d, s.id, { pronouns: e.target.value as Pronouns }))}
                aria-label={`Pronouns for ${s.name}`}
              >
                <option value="they">they/them</option>
                <option value="she">she/her</option>
                <option value="he">he/him</option>
              </select>
              <ConfirmButton
                label="Remove"
                confirmLabel="Remove and delete comments?"
                className="btn btn-quiet"
                onConfirm={() => update((d) => removeStudent(d, s.id))}
              />
            </li>
          ))}
        </ul>
        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newStudent.trim()) return;
            update((d) => addStudent(d, newStudent));
            setNewStudent('');
          }}
        >
          <input value={newStudent} onChange={(e) => setNewStudent(e.target.value)} placeholder="Student name" aria-label="New student name" />
          <button type="submit" className="btn">Add student</button>
        </form>
      </section>

      <section className="panel">
        <h2 className="panel-title">Subjects</h2>
        <ul className="settings-rows">
          {data.subjects.map((s, i) => (
            <li key={s.id} className="settings-row">
              <input value={s.name} onChange={(e) => update((d) => renameSubject(d, s.id, e.target.value))} aria-label="Subject name" />
              <button type="button" className="btn btn-quiet" disabled={i === 0} onClick={() => update((d) => moveSubject(d, s.id, -1))} aria-label={`Move ${s.name} up`}>
                ↑
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={i === data.subjects.length - 1}
                onClick={() => update((d) => moveSubject(d, s.id, 1))}
                aria-label={`Move ${s.name} down`}
              >
                ↓
              </button>
              <ConfirmButton
                label="Remove"
                confirmLabel="Remove with its lists and comments?"
                className="btn btn-quiet"
                onConfirm={() => update((d) => removeSubject(d, s.id))}
              />
            </li>
          ))}
        </ul>
        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSubject.trim()) return;
            update((d) => addSubject(d, newSubject));
            setNewSubject('');
          }}
        >
          <input value={newSubject} onChange={(e) => setNewSubject(e.target.value)} placeholder="Subject name, e.g. Career Education" aria-label="New subject name" />
          <button type="submit" className="btn">Add subject</button>
        </form>
      </section>

      <section className="panel">
        <h2 className="panel-title">Report card</h2>
        <label className="field">
          <span>Character limit per comment</span>
          <input
            type="number"
            min={100}
            step={50}
            value={data.settings.charLimit}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (n > 0) update((d) => setCharLimit(d, n));
            }}
          />
        </label>
        <p className="muted small">Match this to the limit in MyEducation BC.</p>
      </section>

      <section className="panel">
        <h2 className="panel-title">AI helper</h2>
        <label className="field">
          <span>Passcode</span>
          <input type="password" value={passcode} onChange={(e) => onPasscodeChange(e.target.value)} autoComplete="off" />
        </label>
        <label className="field field-wide">
          <span>Style notes</span>
          <textarea
            rows={6}
            value={data.settings.aiStyle}
            maxLength={MAX_STYLE_CHARS}
            onChange={(e) => update((d) => setAiStyle(d, e.target.value))}
          />
        </label>
        <div className="actions">
          <button
            type="button"
            className="btn btn-quiet"
            disabled={data.settings.aiStyle === DEFAULT_AI_STYLE}
            onClick={() => update((d) => setAiStyle(d, DEFAULT_AI_STYLE))}
          >
            Reset to default
          </button>
        </div>
        <p className="muted small">
          Added to every Polish and Shorten. Blank uses the default. The AI always keeps your meaning, keeps BC terms like
          Proficient, and never sees the student's name.
        </p>
        <p className="muted small">
          Polish and Shorten send only the comment text. The student's name is swapped for "[Student]" first, so names never
          leave this computer.
        </p>
      </section>

      <section className="panel">
        <h2 className="panel-title">Start a new term</h2>
        <p className="small">Clears every comment. Students, subjects and comment lists stay.</p>
        <ConfirmButton label="Clear all comments" confirmLabel="Click again to clear all comments" className="btn" onConfirm={() => update(clearComments)} />
      </section>
    </div>
  );
}
