import { useState, type ReactNode } from 'react';
import {
  MAX_PAST_TERMS, addSubject, moveSubject, removePastTerm, removeStudent, removeSubject,
  renameSubject, resetStarterLists, setAiStyle, setCharLimit, setSubjectGraded, startNewTerm, updateStudent,
} from '../store';
import { MAX_STYLE_CHARS } from '../ai';
import { DEFAULT_AI_STYLE } from '../seed';
import type { AppData, Pronouns } from '../types';
import AddStudents from './AddStudents';
import ClassWriteUp from './ClassWriteUp';
import ConfirmButton from './ConfirmButton';

/** A likely name for the term being finished, from the month. The teacher can change it. */
function suggestTermName(date: Date): string {
  const month = date.getMonth();
  if (month >= 8 || month === 0) return 'Term 1';
  if (month <= 3) return 'Term 2';
  return 'Year end';
}

interface Props {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  passcode: string;
  onPasscodeChange: (code: string) => void;
}

export default function Settings({ data, update, passcode, onPasscodeChange }: Props) {
  const [newSubject, setNewSubject] = useState('');
  const [termName, setTermName] = useState(() => suggestTermName(new Date()));

  return (
    <div className="settings">
      <Section
        title="Students"
        intro={
          <>
            Paste a list with one name per line to add the whole class. Pronouns fill in {'{their}'} and similar words in
            comment lines, and guide the AI.
          </>
        }
      >
        {data.students.length === 0 ? (
          <p className="muted small">No students yet.</p>
        ) : (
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
        )}
        <AddStudents students={data.students} update={update} />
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
        title="Starter comment lines"
        intro="Replaces the sections of the built-in subjects with the latest starter lines. Your own subjects and all comments stay. Edits to built-in sections are lost."
      >
        <div>
          <ConfirmButton
            label="Load latest starter lines"
            confirmLabel="Click again to replace sections"
            className="btn"
            onConfirm={() => update(resetStarterLists)}
          />
        </div>
      </Section>

      <Section title="Report card" intro="Match the limit to the one in MyEducation BC.">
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
        <ClassWriteUp data={data} />
      </Section>

      <Section
        title="AI helper"
        intro={
          <>
            Polish and Shorten send only the comment text. The student's name is swapped for "[Student]" first, so names
            never leave this computer.
          </>
        }
      >
        <label className="field">
          <span>Passcode</span>
          <input
            type="password"
            value={passcode}
            onChange={(e) => onPasscodeChange(e.target.value)}
            autoComplete="off"
          />
        </label>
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
        title="Start a new term"
        intro={`Saves this term's comments and levels, then clears them. Students, subjects and comment lines stay. Earlier comments show below the editor. Keeps the last ${MAX_PAST_TERMS} terms.`}
      >
        <div className="add-row">
          <input
            value={termName}
            onChange={(e) => setTermName(e.target.value)}
            aria-label="Name for the term you are finishing"
          />
          <ConfirmButton
            label="Start new term"
            confirmLabel="Click again to start"
            className="btn"
            onConfirm={() => update((d) => startNewTerm(d, termName))}
          />
        </div>
        {data.pastTerms.length > 0 && (
          <>
            <h3 className="sub-title">Saved terms</h3>
            <ul className="settings-rows">
              {data.pastTerms.map((t) => (
                <li key={t.id} className="settings-row">
                  <span className="grow">{t.name}</span>
                  <ConfirmButton
                    label="Delete"
                    confirmLabel="Delete for good?"
                    className="btn btn-quiet"
                    onConfirm={() => update((d) => removePastTerm(d, t.id))}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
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
