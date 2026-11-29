import type { Edit } from '../ai';
import { replaceOnce, wordDiff } from '../text';

export interface Suggestion extends Edit {
  id: number;
  status: 'pending' | 'accepted' | 'rejected';
}

interface Props {
  suggestions: Suggestion[];
  /** e.g. "Warmer", shown in the heading. */
  label: string;
  comment: string;
  charLimit: number;
  /** Selects the sentence in the comment box so the teacher can see where it is. */
  onFind: (text: string) => void;
  onAccept: (id: number) => void;
  onReject: (id: number) => void;
  onAcceptAll: () => void;
  onClose: () => void;
}

/** The comment with every pending change that still fits applied. */
export function applyAll(comment: string, suggestions: Suggestion[]): { text: string; used: number[] } {
  let text = comment;
  const used: number[] = [];
  for (const s of suggestions) {
    if (s.status !== 'pending') continue;
    const next = replaceOnce(text, s.from, s.to);
    if (next === null) continue;
    text = next;
    used.push(s.id);
  }
  return { text, used };
}

export default function AiSuggestions({ suggestions, label, comment, charLimit, onFind, onAccept, onReject, onAcceptAll, onClose }: Props) {
  const pending = suggestions.filter((s) => s.status === 'pending');
  const handled = suggestions.length - pending.length;

  if (suggestions.length === 0) {
    return (
      <div className="suggestion suggestion-empty">
        <span>Looks good. The AI has no changes to suggest{label ? ` for "${label}"` : ''}.</span>
        <button type="button" className="btn btn-quiet btn-small" onClick={onClose}>
          Close
        </button>
      </div>
    );
  }
  if (pending.length === 0) return null;

  const all = applyAll(comment, suggestions);
  const usable = all.used.length;

  return (
    <div className="suggestion">
      <div className="suggestion-head">
        <strong>
          {pending.length} {pending.length === 1 ? 'suggestion' : 'suggestions'}
          {label && <span className="muted"> · {label}</span>}
          {handled > 0 && <span className="muted"> · {handled} done</span>}
        </strong>
        <div className="actions">
          {usable > 0 && (
            <span className={`count ${all.text.length > charLimit ? 'count-over' : ''}`} title="Length if you use them all">
              {all.text.trim().length} / {charLimit}
            </span>
          )}
          <button type="button" className="btn btn-small" onClick={onAcceptAll} disabled={usable === 0}>
            ✓ Use all
          </button>
          <button type="button" className="btn btn-quiet btn-small" onClick={onClose}>
            ✗ Dismiss all
          </button>
        </div>
      </div>
      <ul className="edit-list">
        {pending.map((s) => (
          <EditCard
            key={s.id}
            suggestion={s}
            stale={!comment.includes(s.from)}
            onFind={() => onFind(s.from)}
            onAccept={() => onAccept(s.id)}
            onReject={() => onReject(s.id)}
          />
        ))}
      </ul>
    </div>
  );
}

function EditCard({ suggestion: s, stale, onFind, onAccept, onReject }: {
  suggestion: Suggestion;
  stale: boolean;
  onFind: () => void;
  onAccept: () => void;
  onReject: () => void;
}) {
  const parts = wordDiff(s.from, s.to);
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const kept = parts.filter((p) => p.kind === 'same').reduce((n, p) => n + words(p.text), 0);
  // Small changes read best inline. Big rewrites read best as before and after.
  const inline = kept >= words(s.from) * 0.5;
  const delta = s.to.length - s.from.length;

  return (
    <li className={`edit-card ${stale ? 'edit-card-stale' : ''}`}>
      <button type="button" className="edit-text" onClick={onFind} disabled={stale} title="Show this sentence in the comment">
        {!s.to ? (
          <del className="diff-del">{s.from}</del>
        ) : inline ? (
          parts.map((p, i) =>
            p.kind === 'same' ? <span key={i}>{p.text}</span> : p.kind === 'del' ? <del key={i} className="diff-del">{p.text}</del> : <ins key={i} className="diff-add">{p.text}</ins>,
          )
        ) : (
          <>
            <del className="diff-del diff-before">{s.from}</del>
            <span className="diff-after">{s.to}</span>
          </>
        )}
      </button>
      <div className="edit-meta">
        <span className="muted small">
          {stale ? 'No longer matches the comment' : [s.why || (s.to ? '' : 'remove'), delta ? `${delta > 0 ? '+' : '−'}${Math.abs(delta)} chars` : ''].filter(Boolean).join(' · ')}
        </span>
        <span className="edit-buttons">
          <button type="button" className="btn btn-small btn-primary" onClick={onAccept} disabled={stale} aria-label="Use this change" title="Use this change">
            ✓
          </button>
          <button type="button" className="btn btn-small" onClick={onReject} aria-label="Keep the original" title="Keep the original">
            ✗
          </button>
        </span>
      </div>
    </li>
  );
}
