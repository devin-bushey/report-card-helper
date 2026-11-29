import { useEffect, useRef } from 'react';

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const ALT = MAC ? '⌥' : 'Alt';
const CMD = MAC ? '⌘' : 'Ctrl';

interface Props {
  onClose: () => void;
}

/** How to use the app. Shown on the first visit, and again from the Help button. */
export default function Welcome({ onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="welcome"
      aria-labelledby="welcome-title"
      onClose={onClose}
      // A click on the dim backdrop lands on the dialog itself.
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <h2 id="welcome-title">Welcome to Report Card Helper</h2>
      <p className="muted">Build each comment from lines you click, then copy it into the report card.</p>

      <ol className="welcome-steps">
        <li>
          <strong>Add your students.</strong> Type a name, or paste your whole class list at once.
        </li>
        <li>
          <strong>Pick a subject and a student.</strong> Subjects are the tabs along the top.
        </li>
        <li>
          <strong>Click lines in the comment bank.</strong> They go into the comment in order, whatever order you click
          them in. Click a line again to take it out. Ready-made lists add a whole list in one click. You can still type
          in the box.
        </li>
        <li>
          <strong>Choose a level</strong> (Emerging to Extending) for graded subjects. It stays out of the comment.
        </li>
        <li>
          <strong>Copy &amp; next</strong> copies the comment, marks it done and moves to the next student. Lists and
          bold labels paste into Google Docs as they look here.
        </li>
        <li>
          <strong>Polish</strong> and <strong>Shorten</strong> ask the AI to tidy a comment. It never sees the
          student's name, and you choose whether to keep what it suggests.
        </li>
      </ol>

      <p className="small muted">
        Shortcuts: <kbd>{CMD}</kbd> <kbd>Enter</kbd> copy and next · <kbd>{ALT}</kbd> <kbd>Enter</kbd> done and next ·{' '}
        <kbd>{ALT}</kbd> <kbd>↑</kbd> <kbd>↓</kbd> change
        student · <kbd>{ALT}</kbd> <kbd>←</kbd> <kbd>→</kbd> change subject.
      </p>
      <p className="small muted">
        Your work is saved in this browser. Sign in under Settings to also save it to the cloud and use the AI. Edit
        the comment bank with ✎ Edit.
      </p>

      <div className="welcome-foot">
        <button type="button" className="btn btn-primary" onClick={() => ref.current?.close()} autoFocus>
          Get started
        </button>
      </div>
    </dialog>
  );
}
