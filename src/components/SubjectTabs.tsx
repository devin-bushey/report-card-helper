import { useEffect, useRef } from 'react';
import type { Subject } from '../types';

interface Props {
  subjects: Subject[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  doneCount: (subject: Subject) => number;
  studentCount: number;
}

export default function SubjectTabs({ subjects, selectedId, onSelect, doneCount, studentCount }: Props) {
  const navRef = useRef<HTMLElement>(null);

  // In narrow windows the tabs scroll sideways, so keep the chosen one in view.
  useEffect(() => {
    navRef.current?.querySelector('.tab-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId]);

  return (
    <nav className="tabs" aria-label="Subjects" ref={navRef}>
      {subjects.map((s) => {
        const done = doneCount(s);
        const complete = studentCount > 0 && done === studentCount;
        return (
          <button
            key={s.id}
            type="button"
            className={`tab ${s.id === selectedId ? 'tab-active' : ''} ${complete ? 'tab-complete' : ''}`}
            onClick={() => onSelect(s.id)}
            aria-current={s.id === selectedId ? 'page' : undefined}
          >
            {s.name}
            {studentCount > 0 && (
              <>
                <span className="tab-count">{complete ? '✓' : `${done}/${studentCount}`}</span>
                <span className="tab-bar" aria-hidden="true">
                  <span className="tab-bar-fill" style={{ width: `${(done / studentCount) * 100}%` }} />
                </span>
              </>
            )}
          </button>
        );
      })}
    </nav>
  );
}
