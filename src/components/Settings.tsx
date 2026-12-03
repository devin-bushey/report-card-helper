import { useState, type ReactNode } from 'react';
import {
  addSubject, moveStudent, moveSubject, removeStudent, removeSubject, sortStudents,
  renameSubject, resetStarterLists, setAiStyle, setPronouns, setSubjectGraded, updateStudent,
} from '../store';
import { MAX_STYLE_CHARS } from '../ai';
import { DEFAULT_AI_STYLE } from '../seed';
import { PRONOUN_LABELS } from '../pronouns';
import type { AppData, Pronouns, Student } from '../types';
import Account from './Account';
import AddStudents from './AddStudents';
import Backup from './Backup';
import ClassWriteUp from './ClassWriteUp';
import ConfirmButton from './ConfirmButton';

interface Props {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  email: string | undefined;
  onSignOut: () => Promise<string | null>;
}

export default function Settings({ data, update, email, onSignOut }: Props) {
  const [newSubject, setNewSubject] = useState('');
  const [pronounNote, setPronounNote] = useState('');

  /** Changes pronouns and rewrites the student's comments to match. */
  const changePronouns = (s: Student, to: Pronouns) => {
    const after = setPronouns(data, s.id, to);
    const n = Object.entries(after.comments[s.id] ?? {}).filter(([k, v]) => v !== data.comments[s.id]?.[k]).length;
    update((d) => setPronouns(d, s.id, to));
    const name = s.name.trim() || 'this student';
    setPronounNote(n ? `Changed ${name}'s ${n === 1 ? 'comment' : `${n} comments`} to ${PRONOUN_LABELS[to]}.` : '');
  };

  return (
    <div className="settings">
      <Section
        title="Account"
        intro="Your data is stored in Canada and only your account can open it."
      >
        <Account email={email} onSignOut={onSignOut} />
      </Section>

      <Section
        title="Students"
        intro={
          <>
            Paste a list with one name per line to add the whole class. The Write page lists them in this order. Pronouns
            fill in {'{their}'} and similar words in comment lines, change with Copy to next, and guide the AI. Changing
            a student's pronouns also changes them in that student's comments.
          </>
        }
      >
        {data.students.length === 0 ? (
          <p className="muted small">No students yet. Empty bus!</p>
        ) : (
          <ul className="settings-rows">
            {data.students.map((s, i) => (
              <li key={s.id} className="settings-row">
                <input
                  value={s.name}
                  onChange={(e) => update((d) => updateStudent(d, s.id, { name: e.target.value }))}
                  aria-label="Student name"
                />
                <select
                  value={s.pronouns}
                  onChange={(e) => changePronouns(s, e.target.value as Pronouns)}
                  aria-label={`Pronouns for ${s.name}`}
                >
                  <option value="they">they/them</option>
                  <option value="she">she/her</option>
                  <option value="he">he/him</option>
                </select>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={i === 0}
                  onClick={() => update((d) => moveStudent(d, s.id, -1))}
                  aria-label={`Move ${s.name} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={i === data.students.length - 1}
                  onClick={() => update((d) => moveStudent(d, s.id, 1))}
                  aria-label={`Move ${s.name} down`}
                >
                  ↓
                </button>
                <ConfirmButton
                  label="Remove"
                  confirmLabel="Remove and delete comments?"
                  className="btn btn-quiet"
                  onConfirm={() => update((d) => removeStudent(d, s.id))}
                />
              </li>
            ))}
          </ul>
        )}
        {pronounNote && (
          <p className="muted small" role="status">
            {pronounNote}
          </p>
        )}
        <AddStudents students={data.students} update={update} />
        {data.students.length > 1 && (
          <ConfirmButton
            label="Sort A–Z"
            confirmLabel="Click again to sort by name"
            className="btn btn-quiet btn-small sort-students"
            title="Put students in order by name. Your own order is replaced."
            onConfirm={() => update(sortStudents)}
          />
        )}
      </Section>

      <Section title="Subjects" intro="The tabs on the Write page, in this order. Tick Proficiency for subjects that get a Proficiency Scale level.">
        <ul className="settings-rows">
          {data.subjects.map((s, i) => (
            <li key={s.id} className="settings-row">
              <input
                value={s.name}
                onChange={(e) => update((d) => renameSubject(d, s.id, e.target.value))}
                aria-label="Subject name"
              />
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={s.graded}
                  onChange={(e) => update((d) => setSubjectGraded(d, s.id, e.target.checked))}
                />
                Proficiency
              </label>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={i === 0}
                onClick={() => update((d) => moveSubject(d, s.id, -1))}
                aria-label={`Move ${s.name} up`}
              >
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
          <input
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="Subject name, e.g. Career Education"
            aria-label="New subject name"
          />
          <button type="submit" className="btn">
            Add subject
          </button>
        </form>
      </Section>

      <Section
        title="Comment bank"
        intro="Swaps the comment bank lines for the built-in subjects back to the default lines. Use it to get new default lines after an update, or to undo your edits. Comments you have written are not changed."
      >
        <div>
          <ConfirmButton
            label="Reset comment bank to default"
            confirmLabel="Click again to reset"
            className="btn"
            onConfirm={() => update(resetStarterLists)}
          />
        </div>
      </Section>

      <Section title="Report card" intro="Copy every comment at once.">
        <ClassWriteUp data={data} />
      </Section>

      <Section
        title="AI helper"
        intro={
          <>
            Polish and Shorten send only the comment text. The student's name is swapped for "[Student]" first, so names
            are never sent to the AI. You need to be signed in to use them.
          </>
        }
      >
        <label className="field field-wide">
          <span>Style notes</span>
          <textarea
            rows={7}
            value={data.settings.aiStyle}
            maxLength={MAX_STYLE_CHARS}
            onChange={(e) => update((d) => setAiStyle(d, e.target.value))}
          />
        </label>
        <p className="muted small">
          Added to every Polish and Shorten. Blank uses the default. The AI always keeps your meaning and BC terms like
          Proficient.
        </p>
        <div>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={data.settings.aiStyle === DEFAULT_AI_STYLE}
            onClick={() => update((d) => setAiStyle(d, DEFAULT_AI_STYLE))}
          >
            Reset to default
          </button>
        </div>
      </Section>

      <Section
        title="Backup"
        intro="Download everything as a file to keep your own copy. Restoring a file replaces your current work, including the cloud copy when you are signed in."
      >
        <Backup data={data} update={update} />
      </Section>
    </div>
  );
}

/** One settings group: title and explanation on the left, controls on the right. */
function Section({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <section className="panel settings-section">
      <div className="settings-intro">
        <h2 className="panel-title">{title}</h2>
        <p className="muted small">{intro}</p>
      </div>
      <div className="settings-body">{children}</div>
    </section>
  );
}
