import type { Subject } from '../types';

interface Props {
  subjects: Subject[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  doneCount: (subjectId: string) => number;
  studentCount: number;
}

export default function SubjectTabs({ subjects, selectedId, onSelect, doneCount, studentCount }: Props) {
  return (
    <nav className="tabs" aria-label="Subjects">
      {subjects.map((s) => {
        const done = doneCount(s.id);
        const complete = studentCount > 0 && done === studentCount;
        return (
          <button
            key={s.id}
            type="button"
            className={`tab ${s.id === selectedId ? 'tab-active' : ''}`}
            onClick={() => onSelect(s.id)}
            aria-current={s.id === selectedId ? 'page' : undefined}
          >
            {s.name}
            {studentCount > 0 && (
              <span className={`tab-count ${complete ? 'tab-count-done' : ''}`}>
                {done}/{studentCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
