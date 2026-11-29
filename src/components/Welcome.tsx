import { useEffect, useRef, useState } from 'react';
import { CoffeeLink } from './Credit';

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const ALT = MAC ? '⌥' : 'Alt';
const CMD = MAC ? '⌘' : 'Ctrl';

/** One shown at random each time Help opens. */
const TIPS = [
  'Pasted a comment from another student? Fix name in Ask AI swaps in the right name and pronouns.',
  'Change your style notes in Settings to make Polish and Shorten sound more like you.',
  'Save a line you keep typing: Ask AI can suggest bank lines, or add your own with ✎ Edit.',
  'Download a backup from Settings before a big change. Snacks are optional.',
  'Drag the corner of the comment box to make it taller.',
  'Changed a comment after copying it? Its dot turns amber so you know to copy it again.',
];

interface Props {
  onClose: () => void;
}

/** How to use the app. Shown on the first visit, and again from the Help button. */
export default function Welcome({ onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);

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
      <h2 id="welcome-title" className="welcome-title">
        <img src="/bus.svg" alt="" className="welcome-bus" />
        Welcome aboard Frizzle!
      </h2>
      <p className="muted">Build each comment from lines you click, then copy it into the report card. Here's the route.</p>

      <ol className="welcome-steps">
        <li>
          <strong>Add your students.</strong> Type a name, or paste your whole class list at once.
        </li>
        <li>
          <strong>Pick a subject and a student.</strong> Subjects are the tabs along the top. The dot by each name shows
          how far along it is: empty, started, or ✓ done.
        </li>
        <li>
          <strong>Click lines in the comment bank.</strong> They go in order, whatever order you click them. Click a line
          again to take it out. Type in the box too, with <strong>Bold</strong> and • Bullets.
        </li>
        <li>
          <strong>Choose a level</strong> (Emerging to Extending) for graded subjects. It stays out of the comment.
        </li>
        <li>
          <strong>Ask AI</strong> for strengths, next steps, a reword or a check. It suggests, you choose what goes in.
          More tools has Polish, Shorten and tone. The AI never sees student names.
        </li>
        <li>
          <strong>Copy</strong> it into the report card. Copying marks it done. It pastes into Google Docs as it looks
          here.
        </li>
      </ol>

      <h3 className="welcome-sub">Handy extras</h3>
      <ul className="welcome-extras">
        <li>
          <strong>Copy to next</strong> puts this comment in the next student's box, with their name and pronouns.
        </li>
        <li>
          <strong>Done &amp; next</strong> ticks a comment off without copying.
        </li>
        <li>
          The <strong>✓ Mark … done</strong> button under the student list ticks off every written comment in a subject.
        </li>
        <li>
          <strong>Copy full write-up</strong> copies every student and subject, to paste into one Google Doc.
        </li>
      </ul>

      <p className="small muted welcome-keys">
        Shortcuts: <kbd>{CMD}</kbd> <kbd>Enter</kbd> copy and next · <kbd>{ALT}</kbd> <kbd>Enter</kbd> done and next ·{' '}
        <kbd>{ALT}</kbd> <kbd>↑</kbd> <kbd>↓</kbd> change student · <kbd>{ALT}</kbd> <kbd>←</kbd> <kbd>→</kbd> change
        subject.
      </p>
      <p className="small muted">
        Your work saves to the cloud as you go. Edit the comment bank with ✎ Edit. Style notes and backups are in
        Settings.
      </p>

      <p className="welcome-tip small">
        <span aria-hidden="true">🔬</span> <strong>Field trip tip:</strong> {tip}
      </p>

      <div className="welcome-foot">
        <p className="small muted credit">
          Frizzle is free. Every coffee goes to the AI bill and the developer's coffee cup. <CoffeeLink />
        </p>
        <button type="button" className="btn btn-primary" onClick={() => ref.current?.close()} autoFocus>
          Seatbelts, everyone!
        </button>
      </div>
    </dialog>
  );
}
