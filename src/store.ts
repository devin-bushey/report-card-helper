import { createSeedData, createStarterSubject, DEFAULT_AI_STYLE, starterLinks } from './seed';
import type { AppData, CommentList, Pronouns, Student } from './types';

export const STORAGE_KEY = 'report-card-helper:data';
const PASSCODE_KEY = 'report-card-helper:passcode';

const newId = () => crypto.randomUUID();

// ---------- Persistence ----------

export function loadData(): AppData {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return createSeedData();
  try {
    return parseData(raw);
  } catch (err) {
    console.error('Saved data was unreadable, starting fresh', err);
    // Keep the bad copy so nothing is lost for good.
    localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw);
    return createSeedData();
  }
}

/** Saves to the browser. Skips the write when nothing changed (avoids echo between tabs). */
export function saveData(data: AppData): void {
  const json = JSON.stringify(data);
  if (localStorage.getItem(STORAGE_KEY) !== json) localStorage.setItem(STORAGE_KEY, json);
}

/** Asks the browser not to clear our storage when space runs low. */
export function requestPersistentStorage(): void {
  navigator.storage?.persist?.().catch(() => {});
}

export const loadPasscode = () => localStorage.getItem(PASSCODE_KEY) ?? '';
export const savePasscode = (code: string) => localStorage.setItem(PASSCODE_KEY, code);

/** Parses and checks saved data. Throws on anything unexpected. */
export function parseData(json: string): AppData {
  const d = JSON.parse(json) as Partial<AppData>;
  const version = (d as { version?: unknown } | null)?.version;
  const isArray = (v: unknown) => Array.isArray(v);
  if (
    typeof version !== 'number' ||
    version < 1 ||
    version > CURRENT_VERSION ||
    !isArray(d.subjects) ||
    !isArray(d.lists) ||
    !isArray(d.students) ||
    typeof d.comments !== 'object' ||
    d.comments === null ||
    typeof d.settings?.charLimit !== 'number'
  ) {
    throw new Error('Saved data is not in the expected format.');
  }
  let data = d as AppData;
  for (const step of UPGRADES) {
    if (version < step.to) data = addStarterSubjects(data, step);
  }
  // Version 4 added the AI style notes.
  if (typeof data.settings.aiStyle !== 'string') {
    data = { ...data, settings: { ...data.settings, aiStyle: DEFAULT_AI_STYLE } };
  }
  return addMissingLinks({ ...data, version: CURRENT_VERSION });
}

const CURRENT_VERSION = 4;

/**
 * New starter subjects added in each version. Each step runs once, so a subject the teacher
 * later removes stays removed.
 */
const UPGRADES: { to: number; names: string[]; place: 'start' | 'beforeGeneral' }[] = [
  { to: 2, names: ['Career Education', 'ADST'], place: 'beforeGeneral' },
  { to: 3, names: ['Main Comment'], place: 'start' },
];

function addStarterSubjects(d: AppData, step: (typeof UPGRADES)[number]): AppData {
  const sameName = (s: { name: string }, name: string) => s.name.trim().toLowerCase() === name.toLowerCase();
  let subjects = [...d.subjects];
  let lists = [...d.lists];
  step.names.forEach((name, i) => {
    if (subjects.some((s) => sameName(s, name))) return;
    const built = createStarterSubject(name);
    if (!built) return;
    const general = subjects.findIndex((s) => sameName(s, 'general'));
    const at = step.place === 'start' ? i : general >= 0 ? general : subjects.length;
    subjects = [...subjects.slice(0, at), built.subject, ...subjects.slice(at)];
    lists = [...lists, ...built.lists];
  });
  return { ...d, subjects, lists };
}

/** Data saved before curriculum links existed gets them filled in for the starter subjects. */
function addMissingLinks(d: AppData): AppData {
  return {
    ...d,
    subjects: d.subjects.map((s) => {
      if (s.links) return s;
      const links = starterLinks(s.name);
      return links ? { ...s, links } : s;
    }),
  };
}

// ---------- Students ----------

export function addStudent(d: AppData, name: string): AppData {
  const student: Student = { id: newId(), name: name.trim(), pronouns: 'they' };
  return { ...d, students: [...d.students, student] };
}

export function updateStudent(
  d: AppData,
  id: string,
  patch: Partial<{ name: string; pronouns: Pronouns }>,
): AppData {
  return { ...d, students: d.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

export function removeStudent(d: AppData, id: string): AppData {
  const { [id]: _removed, ...comments } = d.comments;
  return { ...d, students: d.students.filter((s) => s.id !== id), comments };
}

// ---------- Subjects ----------

export function addSubject(d: AppData, name: string): AppData {
  return { ...d, subjects: [...d.subjects, { id: newId(), name: name.trim() }] };
}

export function renameSubject(d: AppData, id: string, name: string): AppData {
  return { ...d, subjects: d.subjects.map((s) => (s.id === id ? { ...s, name } : s)) };
}

export function removeSubject(d: AppData, id: string): AppData {
  const comments: AppData['comments'] = {};
  for (const [studentId, bySubject] of Object.entries(d.comments)) {
    const { [id]: _removed, ...rest } = bySubject;
    comments[studentId] = rest;
  }
  return {
    ...d,
    subjects: d.subjects.filter((s) => s.id !== id),
    lists: d.lists.filter((l) => l.subjectId !== id),
    comments,
  };
}

export function moveSubject(d: AppData, id: string, direction: -1 | 1): AppData {
  const i = d.subjects.findIndex((s) => s.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= d.subjects.length) return d;
  const subjects = [...d.subjects];
  [subjects[i], subjects[j]] = [subjects[j], subjects[i]];
  return { ...d, subjects };
}

// ---------- Comments ----------

export function getComment(d: AppData, studentId: string, subjectId: string): string {
  return d.comments[studentId]?.[subjectId] ?? '';
}

export function setComment(d: AppData, studentId: string, subjectId: string, text: string): AppData {
  return {
    ...d,
    comments: { ...d.comments, [studentId]: { ...d.comments[studentId], [subjectId]: text } },
  };
}

/** Starts a new term: clears every comment but keeps students, subjects and lists. */
export function clearComments(d: AppData): AppData {
  return { ...d, comments: {} };
}

// ---------- Comment lists ----------

function mapList(d: AppData, listId: string, fn: (l: CommentList) => CommentList): AppData {
  return { ...d, lists: d.lists.map((l) => (l.id === listId ? fn(l) : l)) };
}

export function addList(d: AppData, subjectId: string, title: string, id: string = newId()): AppData {
  return { ...d, lists: [...d.lists, { id, subjectId, title: title.trim(), items: [] }] };
}

/** Moves a section up or down among the sections of the same subject. */
export function moveList(d: AppData, listId: string, direction: -1 | 1): AppData {
  const list = d.lists.find((l) => l.id === listId);
  if (!list) return d;
  const sameSubject = d.lists.map((l, i) => (l.subjectId === list.subjectId ? i : -1)).filter((i) => i >= 0);
  const pos = sameSubject.indexOf(d.lists.indexOf(list));
  const target = sameSubject[pos + direction];
  if (target === undefined) return d;
  const lists = [...d.lists];
  [lists[sameSubject[pos]], lists[target]] = [lists[target], lists[sameSubject[pos]]];
  return { ...d, lists };
}

export function renameList(d: AppData, listId: string, title: string): AppData {
  return mapList(d, listId, (l) => ({ ...l, title }));
}

export function removeList(d: AppData, listId: string): AppData {
  return { ...d, lists: d.lists.filter((l) => l.id !== listId) };
}

export function addItem(d: AppData, listId: string, text: string): AppData {
  return mapList(d, listId, (l) => ({ ...l, items: [...l.items, { id: newId(), text: text.trim() }] }));
}

export function updateItem(d: AppData, listId: string, itemId: string, text: string): AppData {
  return mapList(d, listId, (l) => ({
    ...l,
    items: l.items.map((i) => (i.id === itemId ? { ...i, text } : i)),
  }));
}

export function removeItem(d: AppData, listId: string, itemId: string): AppData {
  return mapList(d, listId, (l) => ({ ...l, items: l.items.filter((i) => i.id !== itemId) }));
}

// ---------- Settings ----------

export function setCharLimit(d: AppData, charLimit: number): AppData {
  return { ...d, settings: { ...d.settings, charLimit } };
}

export function setAiStyle(d: AppData, aiStyle: string): AppData {
  return { ...d, settings: { ...d.settings, aiStyle } };
}
