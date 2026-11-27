import { useState } from 'react';
import { addItem, addList, moveList, removeItem, removeList, renameList, updateItem } from '../store';
import { fillLine, isBullet, isLabel, isUsed, stripBullet } from '../text';
import type { AppData, CommentList, Pronouns } from '../types';
import ConfirmButton from './ConfirmButton';

interface Props {
  subjectId: string;
  lists: CommentList[];
  studentName: string | undefined;
  pronouns: Pronouns | undefined;
  comment: string;
  onToggleLine: (filledLine: string) => void;
  update: (fn: (d: AppData) => AppData) => void;
}

export default function CommentBank({ subjectId, lists, studentName, pronouns, comment, onToggleLine, update }: Props) {
  const [editing, setEditing] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newItems, setNewItems] = useState<Record<string, string>>({});
  const [focusSectionId, setFocusSectionId] = useState<string | null>(null);

  const finishEditing = () => {
    // Drop empty lines and give blank sections a title.
    update((d) => ({
      ...d,
      lists: d.lists.map((l) =>
        l.subjectId === subjectId
          ? { ...l, title: l.title.trim() || 'Untitled section', items: l.items.filter((i) => i.text.trim()) }
          : l,
      ),
    }));
    setEditing(false);
    setFocusSectionId(null);
  };

  const submitItem = (listId: string) => {
    const text = newItems[listId]?.trim();
    if (!text) return;
    update((d) => addItem(d, listId, text));
    setNewItems((prev) => ({ ...prev, [listId]: '' }));
  };

  const submitSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    const id = crypto.randomUUID();
    update((d) => addList(d, subjectId, newSectionTitle, id));
    setNewSectionTitle('');
    // Jump to the new section so lines can be added right away.
    setFocusSectionId(id);
  };

  return (
    <section className="panel bank" aria-label="Comment bank">
      <div className="bank-head">
        <h2 className="panel-title">Comment bank</h2>
        {editing ? (
          <button type="button" className="btn btn-primary" onClick={finishEditing}>
            Done
          </button>
        ) : (
          <button type="button" className="btn btn-quiet btn-small" onClick={() => setEditing(true)}>
            ✎ Edit
          </button>
        )}
      </div>

      {editing ? (
        <>
          <p className="muted small">
            Rename, reorder or delete sections and lines. Write <code>{'{name}'}</code> for the student's name, and{' '}
            <code>{'{their}'}</code>, <code>{'{them}'}</code> or <code>{'{themselves}'}</code> for pronouns. Start a line
            with <code>• </code> or <code>- </code> for a bullet.
          </p>
          <form className="add-row add-section" onSubmit={submitSection}>
            <input
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              placeholder="New section, e.g. Work habits"
              aria-label="New section title"
            />
            <button type="submit" className="btn">
              Add section
            </button>
          </form>
        </>
      ) : (
        !studentName && <p className="muted small">Pick a student, then click a line to add it.</p>
      )}

      {lists.length === 0 && !editing && <p className="muted small">No sections yet. Click "Edit sections" to add one.</p>}

      {lists.map((list, index) => (
        <div key={list.id} className="bank-list">
          {editing ? (
            <div className="bank-list-edit-head">
              <input
                className="list-title-input"
                value={list.title}
                onChange={(e) => update((d) => renameList(d, list.id, e.target.value))}
                aria-label="Section title"
              />
              <button
                type="button"
                className="btn btn-quiet"
                disabled={index === 0}
                onClick={() => update((d) => moveList(d, list.id, -1))}
                aria-label={`Move ${list.title} up`}
                title="Move up"
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={index === lists.length - 1}
                onClick={() => update((d) => moveList(d, list.id, 1))}
                aria-label={`Move ${list.title} down`}
                title="Move down"
              >
                ↓
              </button>
              <ConfirmButton
                label="Delete"
                confirmLabel="Delete section?"
                className="btn btn-quiet"
                title="Delete this section and its lines"
                onConfirm={() => update((d) => removeList(d, list.id))}
              />
            </div>
          ) : (
            <h3 className="bank-list-title">{list.title}</h3>
          )}

          <ul className="bank-items">
            {list.items.map((item) => {
              if (editing) {
                return (
                  <li key={item.id} className="bank-item-edit">
                    <textarea
                      value={item.text}
                      rows={2}
                      onChange={(e) => update((d) => updateItem(d, list.id, item.id, e.target.value))}
                      aria-label="Comment line"
                    />
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => update((d) => removeItem(d, list.id, item.id))}
                      aria-label="Delete line"
                      title="Delete line"
                    >
                      ×
                    </button>
                  </li>
                );
              }
              const filled = fillLine(item.text, studentName ?? 'Student', pronouns);
              const used = studentName !== undefined && isUsed(comment, filled);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`bank-item ${used ? 'bank-item-used' : ''} ${isBullet(filled) ? 'bank-item-bullet' : ''} ${isLabel(filled) ? 'bank-item-label' : ''}`}
                    disabled={!studentName}
                    onClick={() => onToggleLine(filled)}
                    title={used ? 'Click to remove from the comment' : 'Click to add to the comment'}
                  >
                    <span className="bank-item-icon" aria-hidden="true">{used ? '✓' : '+'}</span>
                    <span>{isBullet(filled) ? stripBullet(filled) : filled}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {editing && (
            <form
              className="add-row"
              onSubmit={(e) => {
                e.preventDefault();
                submitItem(list.id);
              }}
            >
              <input
                value={newItems[list.id] ?? ''}
                onChange={(e) => setNewItems((prev) => ({ ...prev, [list.id]: e.target.value }))}
                placeholder="New line, e.g. {name} reads with expression."
                aria-label={`New line for ${list.title}`}
                autoFocus={list.id === focusSectionId}
              />
              <button type="submit" className="btn">
                Add
              </button>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}
