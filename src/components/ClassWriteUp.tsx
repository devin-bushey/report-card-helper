import { useState } from 'react';
import type { AppData } from '../types';
import { classWriteUp, copyWriteUp } from '../writeUp';

/** Copies every student's comments at once, to paste into one Google Doc. */
export default function ClassWriteUp({ data }: { data: AppData }) {
  const [copiedCount, setCopiedCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const students = classWriteUp(data);

  const copy = async () => {
    try {
      await copyWriteUp(students);
      setCopiedCount(students.length);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="class-writeup">
      <button type="button" className="btn" onClick={copy} disabled={students.length === 0}>
        Copy full write-up
      </button>
      {failed ? (
        <p className="error small">Copy didn't work. Try again.</p>
      ) : copiedCount !== null ? (
        <p className="small">
          Copied {copiedCount} {copiedCount === 1 ? 'student' : 'students'}.{' '}
          <a href="https://docs.new" target="_blank" rel="noopener noreferrer">
            Open a new Google Doc ↗
          </a>{' '}
          and paste.
        </p>
      ) : (
        <p className="muted small writeup-hint">Every student and subject, to paste into one Google Doc.</p>
      )}
    </div>
  );
}
