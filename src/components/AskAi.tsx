import { useEffect, useRef, useState } from 'react';
import { askChat, NotSignedInError, type ChatMessage } from '../ai';
import { fixNameAndPronouns, PRONOUN_LABELS } from '../pronouns';
import { isUsed, replaceOnce } from '../text';
import type { CommentList, Student } from '../types';
import AiSuggestions, { applyAll, type Suggestion } from './AiSuggestions';
import BankLines from './BankLines';
import FrizzleThinking from './FrizzleThinking';

const MAX_QUESTION_CHARS = 1000;

interface Props {
  student: Student;
  /** The whole class, for fixing a comment pasted from another student. */
  classmates: Student[];
  subjectName: string;
  /** e.g. "Developing", or blank. */
  levelLabel: string;
  comment: string;
  aiStyle: string;
  /** This subject's comment bank sections. */
  lists: CommentList[];
  /** Saves a line to a bank section, or to a new section when null. */
  onSaveToBank: (listId: string | null, text: string) => void;
  /** Adds a sentence to the end of the comment. */
  onAdd: (sentence: string) => void;
  /** Uses AI-changed text for the whole comment, so Undo can bring the old one back. */
  onUseAiText: (text: string) => void;
  /** Selects text in the comment box. */
  onFind: (text: string) => void;
  /** Goes up by one each time the teacher clicks Undo. */
  undoCount: number;
  onSignIn: () => void;
}

/**
 * A short chat for ideas and wording. It never changes the comment by itself: sentences it suggests
 * are added only when the teacher clicks them. It clears when the student or subject changes.
 */
export default function AskAi({
  student, classmates, subjectName, levelLabel, comment, aiStyle, lists, onSaveToBank, onAdd, onUseAiText, onFind, undoCount, onSignIn,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Grow the box to fit what's typed.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [input]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needSignIn, setNeedSignIn] = useState<string | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Show the newest message. Waits a frame so the new bubble is laid out first.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const chat = chatRef.current;
      if (chat) chat.scrollTop = chat.scrollHeight;
      endRef.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, busy]);

  // After Undo, changes that were used can be used again.
  useEffect(() => {
    if (undoCount === 0) return;
    setMessages((list) => list.map((m) => (m.edits ? { ...m, edits: m.edits.map((e) => (e.status === 'accepted' ? { ...e, status: 'pending' } : e)) } : m)));
  }, [undoCount]);

  const setEditStatus = (index: number, ids: number[], status: Suggestion['status']) =>
    setMessages((list) =>
      list.map((m, i) => (i === index && m.edits ? { ...m, edits: m.edits.map((e) => (ids.includes(e.id) ? { ...e, status } : e)) } : m)),
    );

  const acceptEdit = (index: number, id: number) => {
    const e = messages[index].edits?.find((x) => x.id === id);
    const next = e && replaceOnce(comment, e.from, e.to);
    if (next == null) return;
    onUseAiText(next);
    setEditStatus(index, [id], 'accepted');
  };

  const acceptAll = (index: number) => {
    const { text, used } = applyAll(comment, messages[index].edits ?? []);
    if (!used.length) return;
    onUseAiText(text);
    setEditStatus(index, used, 'accepted');
  };

  const at = levelLabel ? ` at the ${levelLabel} level` : '';
  const studentName = student.name;
  const quick = [
    ...(comment.trim()
      ? [
          { label: 'Reword', text: "Reword my comment in fresh words so it doesn't sound like the other students' comments. Keep the meaning, length and layout." },
          { label: 'Reformat', text: 'Reformat my comment so parents can scan it: short paragraphs, and bullets where it lists things. Keep the wording.' },
          { label: 'Check it', text: `Check my comment. Is anything missing: strengths, next steps, and how ${studentName} will be supported? Is anything vague or unclear for parents?` },
        ]
      : []),
    { label: 'Next steps', text: `Give me 3 next-step ideas for ${subjectName}${at}.` },
    { label: 'Strengths', text: `Write 3 strength sentences for ${subjectName}${at}.` },
  ];
  // Runs here, not in the AI: a pasted comment has another student's name, which the AI must never get.
  const fix = fixNameAndPronouns(comment, student, classmates);
  const ownName = studentName.trim().replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, c: string) => gap + c.toUpperCase()) || 'this student';
  const own = PRONOUN_LABELS[student.pronouns];
  const changes = fix
    ? [fix.fromName && `${fix.fromName} to ${ownName}`, fix.fromPronouns && `${PRONOUN_LABELS[fix.fromPronouns]} to ${own}`].filter(Boolean)
    : [];
  const fixTitle = !fix
    ? `Nothing to fix: the comment already uses ${ownName}'s name and ${own} pronouns.`
    : `${changes.length ? `Changes ${changes.join(' and ')}` : `Capitalizes ${ownName}`} right away. Undo puts it back.`;

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const next: ChatMessage[] = [...messages, { role: 'user', text: question }];
    setMessages(next);
    setInput('');
    setError(null);
    setNeedSignIn(null);
    setBusy(true);
    try {
      const { reply, sentences, edits, bankLines } = await askChat({
        messages: next,
        comment,
        subject: subjectName,
        level: levelLabel,
        sections: lists.map((l) => l.title),
        studentName,
        pronouns: student.pronouns,
        style: aiStyle,
      });
      setMessages([...next, { role: 'assistant', text: reply, sentences, bankLines, edits: edits.map((e, id) => ({ ...e, id, status: 'pending' })) }]);
    } catch (err) {
      // Put the question back so it can be sent again.
      setMessages(messages);
      setInput(question);
      if (err instanceof NotSignedInError) setNeedSignIn(err.message);
      else setError(err instanceof Error ? err.message : 'The AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ask-ai">
      {messages.length > 0 && (
        <div className="chat" ref={chatRef}>
          {messages.map((m, i) =>
            m.role === 'user' ? (
              <p key={i} className="chat-bubble chat-bubble-user">{m.text}</p>
            ) : (
              <div key={i} className="chat-ai">
                {m.text && <p className="chat-bubble chat-bubble-ai">{m.text}</p>}
                {m.edits && m.edits.some((e) => e.status === 'pending') && <p className="chat-group">✎ Change your comment</p>}
                {m.edits && m.edits.length > 0 && (
                  <AiSuggestions
                    suggestions={m.edits}
                    label=""
                    comment={comment}
                    onFind={onFind}
                    onAccept={(id) => acceptEdit(i, id)}
                    onReject={(id) => setEditStatus(i, [id], 'rejected')}
                    onAcceptAll={() => acceptAll(i)}
                    onClose={() => setEditStatus(i, m.edits!.map((e) => e.id), 'rejected')}
                  />
                )}
                {m.sentences && m.sentences.length > 0 && <p className="chat-group">+ Add to this comment</p>}
                {m.sentences?.map((s) => {
                  const used = isUsed(comment, s);
                  return (
                    <button
                      key={s}
                      type="button"
                      className={`bank-item ${used ? 'bank-item-used' : ''}`}
                      onClick={() => onAdd(s)}
                      disabled={used}
                      title={used ? 'Already in the comment' : 'Add to the end of the comment'}
                    >
                      <span className="bank-item-icon">{used ? '✓' : '+'}</span>
                      <span>{s}</span>
                    </button>
                  );
                })}
                {m.bankLines && m.bankLines.length > 0 && (
                  <>
                    <p className="chat-group">Save to comment bank</p>
                    <BankLines lines={m.bankLines} lists={lists} onSave={onSaveToBank} />
                  </>
                )}
              </div>
            ),
          )}
          {busy && (
            <FrizzleThinking />
          )}
          <div ref={endRef} />
        </div>
      )}

      {needSignIn && (
        <div className="prompt-card">
          <p className="small">{needSignIn}</p>
          <div className="inline-row">
            <button type="button" className="btn btn-primary" onClick={onSignIn}>
              Sign in
            </button>
          </div>
        </div>
      )}
      {error && <p className="error small">{error}</p>}

      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter adds a new line.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(input);
            }
          }}
          maxLength={MAX_QUESTION_CHARS}
          placeholder={busy && messages.length === 0 ? 'Thinking…' : 'Ask for ideas or changes, e.g. how can I improve the formatting?'}
          aria-label="Ask the AI"
        />
        <button type="submit" className="chat-send" disabled={busy || !input.trim()} aria-label="Send" title="Send">
          ↑
        </button>
      </form>

      <div className="ai-tools">
        <span className="ai-lead">Quick ask</span>
        <div className="chips" role="group" aria-label="Quick questions">
          <button
            type="button"
            className="chip"
            onClick={() => fix && onUseAiText(fix.text)}
            disabled={busy || !fix}
            title={fixTitle}
          >
            Fix name &amp; pronouns
          </button>
          {quick.map((q) => (
            <button key={q.label} type="button" className="chip chip-quiet" onClick={() => send(q.text)} disabled={busy} title={`Asks now: ${q.text}`}>
              {q.label}
            </button>
          ))}
        </div>
        {messages.length > 0 && (
          <button type="button" className="link small ai-clear" onClick={() => setMessages([])} disabled={busy}>
            Clear chat
          </button>
        )}
      </div>
    </div>
  );
}
