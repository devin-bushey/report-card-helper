import { useRef, useState } from 'react';
import { parseData, STORAGE_KEY } from '../store';
import type { AppData } from '../types';
import ConfirmButton from './ConfirmButton';

interface Props {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Downloads everything as a .json file, and restores from one. */
export default function Backup({ data, update }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: AppData; fileName: string } | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `report-card-helper-backup-${new Date().toLocaleDateString('en-CA')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const pick = async (file: File | undefined) => {
    setMessage(null);
    setPending(null);
    if (!file) return;
    try {
      // parseData checks the file and upgrades backups made by older versions.
      setPending({ data: parseData(await file.text()), fileName: file.name });
    } catch {
      setMessage({ text: "That file isn't a Report Card Helper backup.", error: true });
    }
  };

  const restore = () => {
    if (!pending) return;
    try {
      // Keep what was here, in case the wrong file was picked.
      localStorage.setItem(`${STORAGE_KEY}:before-restore:${Date.now()}`, JSON.stringify(data));
    } catch {
      // Storage full. The restore still goes ahead; the teacher was told to download first.
    }
    update(() => pending.data);
    setPending(null);
    setMessage({ text: 'Restored from backup.', error: false });
  };

  return (
    <>
      <div className="backup-actions">
        <button type="button" className="btn btn-primary" onClick={download}>
          Download backup
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          Restore from backup…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      {pending && (
        <div className="backup-card">
          <p className="small">
            <strong>{pending.fileName}</strong> has {count(pending.data.students.length, 'student')} and{' '}
            {count(pending.data.subjects.length, 'subject')}. Restoring replaces all your current work (and the cloud copy if you're signed in): students, comments,
            levels, the comment bank and settings. Download a backup first if you want to keep what's here now.
          </p>
          <div className="backup-row">
            <ConfirmButton label="Replace my data" confirmLabel="Click again to replace" className="btn" onConfirm={restore} />
            <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {message && <p className={message.error ? 'error small' : 'small'}>{message.text}</p>}
    </>
  );
}
