import { useEffect, useState } from 'react';

/** Little field trip lines shown while the AI works. */
const LINES = [
  'Buckling up…',
  'Checking the map…',
  'Gathering field notes…',
  'Taking a closer look…',
  'Turning left at the volcano…',
  'Asking the class lizard…',
  'Packing snacks for the trip…',
  'Warming up the engine…',
  'Peeking under the microscope…',
  'Following a hunch…',
  'Taking the scenic route…',
  'Hold on to your hats…',
];

/** The AI's waiting bubble: a bouncing bus and a new line every few seconds. */
export default function FrizzleThinking() {
  const [i, setI] = useState(() => Math.floor(Math.random() * LINES.length));

  useEffect(() => {
    // A random line each time, never the same one twice in a row.
    const next = (n: number) => (n + 1 + Math.floor(Math.random() * (LINES.length - 1))) % LINES.length;
    const id = window.setInterval(() => setI(next), 3500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <p className="chat-bubble chat-bubble-ai frizzle-thinking" role="status" aria-label="Thinking">
      <img src="/bus.svg" alt="" className="frizzle-bus" />
      <span key={i} className="frizzle-line" aria-hidden="true">
        {LINES[i]}
      </span>
    </p>
  );
}
