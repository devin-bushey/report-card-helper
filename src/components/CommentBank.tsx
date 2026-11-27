import { useState } from 'react';
import { addItem, addList, removeItem, removeList, renameList, updateItem } from '../store';
import { fillName, isUsed } from '../text';
import type { AppData, CommentList, Link } from '../types';
import ConfirmButton from './ConfirmButton';

interface Props {
  subjectId: string;
  links: Link[];
  lists: CommentList[];
  studentName: string | undefined;
  comment: string;
  onToggleLine: (filledLine: string) => void;
  update: (fn: (d: AppData) => AppData) => void;
}

export default function CommentBank({ subjectId, links, lists, studentName, comment, onToggleLine, update }: Props) {
  const [editing, setEditing] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newItems, setNewItems] = useState<Record<string, string>>({});

  const finishEditing = () => {
    // Drop lines left empty while editing.
    update((d) => ({
      ...d,
      lists: d.lists.map((l) => (l.subjectId === subjectId ? { ...l, items: l.items.filter((i) => i.text.trim()) } : l)),
    }));
    setEditing(false);
  };

  const submitItem = (listId: string) => {
    const text = newItems[listId]?.trim();
    if (!text) return;
    update((d) => addItem(d, listId, text));
    setNewItems((prev) => ({ ...prev, [listId]: '' }));
  };

  const submitList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    update((d) => addList(d, subjectId, newListTitle));
    setNewListTitle('');
  };

  return (
    <section className="panel bank">
      <div className="bank-head">
        <h2 className="panel-title">Comment lists</h2>
        <button type="button" className="btn btn-quiet" onClick={editing ? finishEditing : () => setEditing(true)}>
          {editing ? 'Done' : 'Edit lists'}
        </button>
      </div>

      {links.length > 0 && (
        <p className="curriculum-links small">
          BC curriculum:{' '}
          {links.map((link, i) => (
            <span key={link.url}>
              {i > 0 && ' · '}
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            </span>
          ))}
        </p>
      )}

      {editing ? (
        <p className="muted small">
          Write <code>{'{name}'}</code> where the student's name should go.
        </p>
      ) : (
        !studentName && <p className="muted small">Pick a student, then click a line to add it.</p>
      )}

      {lists.length === 0 && !editing && <p className="muted small">No lists yet. Click "Edit lists" to add one.</p>}

      {lists.map((list) => (
        <div key={list.id} className="bank-list">
          {editing ? (
            <div className="bank-list-edit-head">
              <input
                className="list-title-input"
                value={list.title}
                onChange={(e) => update((d) => renameList(d, list.id, e.target.value))}
                aria-label="List title"
              />
              <ConfirmButton
                label="Delete list"
                confirmLabel="Delete?"
                className="btn btn-quiet small"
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
              const filled = fillName(item.text, studentName ?? 'Student');
              const used = studentName !== undefined && isUsed(comment, filled);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`bank-item ${used ? 'bank-item-used' : ''}`}
                    disabled={!studentName}
                    onClick={() => onToggleLine(filled)}
                    title={used ? 'Click to remove from the comment' : 'Click to add to the comment'}
                  >
                    <span className="bank-item-icon" aria-hidden="true">{used ? '✓' : '+'}</span>
                    <span>{filled}</span>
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
              />
              <button type="submit" className="btn">Add</button>
            </form>
          )}
        </div>
      ))}

      {editing && (
        <form className="add-row new-list" onSubmit={submitList}>
          <input
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            placeholder="New list title, e.g. Work habits"
            aria-label="New list title"
          />
          <button type="submit" className="btn">Add list</button>
        </form>
      )}
    </section>
  );
}
