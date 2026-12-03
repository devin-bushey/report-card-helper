import {
  createSeedData, createStarterSubject, DEFAULT_AI_STYLE, oldProficiencyLines, starterGraded, starterListsFor,
} from './seed';
import { capWords } from './text';
import { pronounsUsed, swapPronouns } from './pronouns';
import type { AppData, ByStudent, CommentList, Level, Pronouns, SectionKind, Status, Student, Subject } from './types';

export const STORAGE_KEY = 'report-card-helper:data';
const PASSCODE_KEY = 'report-card-helper:passcode';
const WELCOMED_KEY = 'report-card-helper:welcomed';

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

/**
 * Saves to the browser. Skips the write when nothing changed (avoids echo between tabs).
 * Returns true when it wrote, meaning this tab made a change.
 */
export function saveData(data: AppData): boolean {
  const json = JSON.stringify(data);
  if (localStorage.getItem(STORAGE_KEY) === json) return false;
  localStorage.setItem(STORAGE_KEY, json);
  return true;
}

/** Asks the browser not to clear our storage when space runs low. */
export function requestPersistentStorage(): void {
  navigator.storage?.persist?.().catch(() => {});
}

/** The old shared AI passcode. Sign-in replaced it. */
export const forgetOldPasscode = () => localStorage.removeItem(PASSCODE_KEY);

/** Whether the welcome guide has been shown in this browser. Kept apart from the comment data. */
export const hasSeenWelcome = () => localStorage.getItem(WELCOMED_KEY) === '1';
export const markWelcomeSeen = () => localStorage.setItem(WELCOMED_KEY, '1');

/** Whether the Improve and Bank tools under Ask AI are shown. Closed until the teacher opens them. */
const AI_TOOLS_KEY = 'report-card-helper:aiToolsOpen';
export const loadAiToolsOpen = () => localStorage.getItem(AI_TOOLS_KEY) === '1';
export const saveAiToolsOpen = (open: boolean) => localStorage.setItem(AI_TOOLS_KEY, open ? '1' : '0');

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
    typeof d.settings !== 'object' ||
    d.settings === null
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
  data = {
    ...data,
    subjects: data.subjects.map((s) => (typeof s.graded === 'boolean' ? s : { ...s, graded: starterGraded(s.name) ?? true })),
    levels: data.levels ?? {},
    // Version 6 added done flags. Older comments start as Started, never Done.
    // Version 9 keeps the comment text from when it was marked done instead of true.
    done: upgradeDone(data.done ?? {}, data.comments),
    // Version 7 added section types. Older sections keep working as plain sentences.
    lists: data.lists.map((l) => (l.kind ? l : { ...l, kind: 'sentences' as const, intro: [] })),
    pastTerms: data.pastTerms ?? [],
  };
  if (version < 5) data = upgradeProficiency(data);
  // Curriculum links were removed from subjects. Drop any saved ones.
  const subjects = data.subjects.map(({ links: _links, ...s }: AppData['subjects'][number] & { links?: unknown }) => s);
  // Version 8 removed the character limit setting.
  const { charLimit: _charLimit, ...settings } = data.settings as AppData['settings'] & { charLimit?: unknown };
  return { ...data, subjects, settings, version: CURRENT_VERSION };
}

const CURRENT_VERSION = 9;

/** Turns old true flags into the current comment text, so nothing shows as changed. */
function upgradeDone(done: ByStudent<string | boolean>, comments: ByStudent<string>): ByStudent<string> {
  const out: ByStudent<string> = {};
  for (const [studentId, bySubject] of Object.entries(done)) {
    for (const [subjectId, v] of Object.entries(bySubject)) {
      if (typeof v === 'string') (out[studentId] ??= {})[subjectId] = v;
      else if (v === true) (out[studentId] ??= {})[subjectId] = comments[studentId]?.[subjectId] ?? '';
    }
  }
  return out;
}
const LEVEL_IN_TEXT = /\bis (Emerging|Developing|Proficient|Extending) in\b/g;

const sameLines = (a: string[], b: string[]) => a.length === b.length && b.every((line) => a.includes(line));

/**
 * Version 5 moved the proficiency level out of the comment into its own field. Removes old
 * Proficiency sections the teacher never edited and picks up levels already written in comments.
 */
function upgradeProficiency(d: AppData): AppData {
  const subjectName = (id: string) => d.subjects.find((s) => s.id === id)?.name ?? '';
  const lists = d.lists.filter((l) => {
    const old = l.title === 'Proficiency' ? oldProficiencyLines(subjectName(l.subjectId)) : undefined;
    return !old || !sameLines(l.items.map((i) => i.text), old);
  });
  const graded = new Set(d.subjects.filter((s) => s.graded).map((s) => s.id));
  const levels: AppData['levels'] = {};
  for (const [studentId, bySubject] of Object.entries(d.comments)) {
    for (const [subjectId, text] of Object.entries(bySubject)) {
      const found = new Set([...text.matchAll(LEVEL_IN_TEXT)].map((m) => m[1].toLowerCase() as Level));
      if (graded.has(subjectId) && found.size === 1) (levels[studentId] ??= {})[subjectId] = [...found][0];
    }
  }
  return { ...d, lists, levels };
}

function dropStudent<T>(m: ByStudent<T>, id: string): ByStudent<T> {
  const { [id]: _removed, ...rest } = m;
  return rest;
}

function dropSubject<T>(m: ByStudent<T>, id: string): ByStudent<T> {
  return Object.fromEntries(
    Object.entries(m).map(([studentId, bySubject]) => {
      const { [id]: _removed, ...rest } = bySubject;
      return [studentId, rest];
    }),
  );
}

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

// ---------- Students ----------

export function addStudent(d: AppData, name: string): AppData {
  const student: Student = { id: newId(), name: name.trim(), pronouns: 'they' };
  return { ...d, students: [...d.students, student] };
}

/** Names from a pasted list that aren't already in the class (ignoring case), without repeats. */
export function namesToAdd(students: Student[], names: string[]): string[] {
  const taken = new Set(students.map((s) => s.name.trim().toLowerCase()));
  return names.filter((name) => {
    const key = name.trim().toLowerCase();
    if (!key || taken.has(key)) return false;
    taken.add(key);
    return true;
  });
}

export function addStudents(d: AppData, names: string[]): AppData {
  const added: Student[] = namesToAdd(d.students, names).map((name) => ({ id: newId(), name: name.trim(), pronouns: 'they' }));
  return { ...d, students: [...d.students, ...added] };
}

export function updateStudent(
  d: AppData,
  id: string,
  patch: Partial<{ name: string; pronouns: Pronouns }>,
): AppData {
  return { ...d, students: d.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

/**
 * Changes a student's pronouns and rewrites their comments to match, so the comment bank still
 * finds its lines in them. A done comment's saved copy changes too, so it isn't shown as edited.
 */
export function setPronouns(d: AppData, id: string, to: Pronouns): AppData {
  const student = d.students.find((s) => s.id === id);
  if (!student || student.pronouns === to) return d;
  const fix = (text: string) => swapPronouns(text, pronounsUsed(text, student.pronouns), to, student.name);
  const comments = Object.fromEntries(Object.entries(d.comments[id] ?? {}).map(([k, v]) => [k, fix(v)]));
  const done = Object.fromEntries(
    Object.entries(d.done[id] ?? {}).map(([k, v]) => [k, v === d.comments[id]?.[k] ? comments[k] : v]),
  );
  return {
    ...updateStudent(d, id, { pronouns: to }),
    comments: { ...d.comments, [id]: comments },
    done: { ...d.done, [id]: done },
  };
}

export function removeStudent(d: AppData, id: string): AppData {
  return {
    ...d,
    students: d.students.filter((s) => s.id !== id),
    comments: dropStudent(d.comments, id),
    levels: dropStudent(d.levels, id),
    done: dropStudent(d.done, id),
    pastTerms: d.pastTerms.map((t) => ({ ...t, comments: dropStudent(t.comments, id), levels: dropStudent(t.levels, id) })),
  };
}

// ---------- Subjects ----------

export function addSubject(d: AppData, name: string): AppData {
  return { ...d, subjects: [...d.subjects, { id: newId(), name: name.trim(), graded: true }] };
}

export function renameSubject(d: AppData, id: string, name: string): AppData {
  return { ...d, subjects: d.subjects.map((s) => (s.id === id ? { ...s, name } : s)) };
}

export function removeSubject(d: AppData, id: string): AppData {
  return {
    ...d,
    subjects: d.subjects.filter((s) => s.id !== id),
    lists: d.lists.filter((l) => l.subjectId !== id),
    comments: dropSubject(d.comments, id),
    levels: dropSubject(d.levels, id),
    done: dropSubject(d.done, id),
    pastTerms: d.pastTerms.map((t) => ({ ...t, comments: dropSubject(t.comments, id), levels: dropSubject(t.levels, id) })),
  };
}

export function setSubjectGraded(d: AppData, id: string, graded: boolean): AppData {
  return { ...d, subjects: d.subjects.map((s) => (s.id === id ? { ...s, graded } : s)) };
}

export function moveStudent(d: AppData, id: string, direction: -1 | 1): AppData {
  const i = d.students.findIndex((s) => s.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= d.students.length) return d;
  const students = [...d.students];
  [students[i], students[j]] = [students[j], students[i]];
  return { ...d, students };
}

/** A to Z by name, ignoring case and accents. */
export function sortStudents(d: AppData): AppData {
  const students = [...d.students].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  return { ...d, students };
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

export function setComment(d: AppData, studentId: string, subjectId: string, raw: string): AppData {
  const text = capWords(raw);
  if (getComment(d, studentId, subjectId) === text) return d;
  const next = { ...d, comments: { ...d.comments, [studentId]: { ...d.comments[studentId], [subjectId]: text } } };
  // A done comment stays done when edited (the editor says it changed), unless it was cleared.
  return text.trim() ? next : setDone(next, studentId, subjectId, false);
}

export function isMarkedDone(d: AppData, studentId: string, subjectId: string): boolean {
  return typeof d.done[studentId]?.[subjectId] === 'string';
}

/** Done, but edited since, so the copy in the report card may be out of date. */
export function isChangedSinceDone(d: AppData, studentId: string, subjectId: string): boolean {
  const doneText = d.done[studentId]?.[subjectId];
  return typeof doneText === 'string' && doneText !== getComment(d, studentId, subjectId);
}

/** Marking done again saves the current text, which clears the changed note. */
export function setDone(d: AppData, studentId: string, subjectId: string, done: boolean): AppData {
  const text = getComment(d, studentId, subjectId);
  if (done ? d.done[studentId]?.[subjectId] === text : !isMarkedDone(d, studentId, subjectId)) return d;
  const { [subjectId]: _old, ...rest } = d.done[studentId] ?? {};
  return { ...d, done: { ...d.done, [studentId]: done ? { ...rest, [subjectId]: text } : rest } };
}

/** Students "Mark all done" would tick for this subject: started, or done but changed since. */
export function studentsToMarkDone(d: AppData, subject: Subject): string[] {
  return d.students
    .filter((s) => {
      const st = getStatus(d, s.id, subject);
      return st === 'started' || (st === 'done' && isChangedSinceDone(d, s.id, subject.id));
    })
    .map((s) => s.id);
}

export function markAllDone(d: AppData, subject: Subject): AppData {
  return studentsToMarkDone(d, subject).reduce((acc, id) => setDone(acc, id, subject.id, true), d);
}

/** Done when the teacher marks it done (or copies it). Anything written counts as started. */
export function getStatus(d: AppData, studentId: string, subject: Subject): Status {
  if (isMarkedDone(d, studentId, subject.id)) return 'done';
  return getComment(d, studentId, subject.id).trim() || getLevel(d, studentId, subject.id) ? 'started' : 'empty';
}

export function getLevel(d: AppData, studentId: string, subjectId: string): Level | undefined {
  return d.levels[studentId]?.[subjectId];
}

export function setLevel(d: AppData, studentId: string, subjectId: string, level: Level | undefined): AppData {
  if (getLevel(d, studentId, subjectId) === level) return d;
  const { [subjectId]: _old, ...rest } = d.levels[studentId] ?? {};
  return { ...d, levels: { ...d.levels, [studentId]: level ? { ...rest, [subjectId]: level } : rest } };
}

// ---------- Comment lists ----------

function mapList(d: AppData, listId: string, fn: (l: CommentList) => CommentList): AppData {
  return { ...d, lists: d.lists.map((l) => (l.id === listId ? fn(l) : l)) };
}

export function addList(d: AppData, subjectId: string, title: string, id: string = newId()): AppData {
  const list: CommentList = { id, subjectId, title: title.trim(), kind: 'paragraph', intro: [], items: [] };
  return { ...d, lists: [...d.lists, list] };
}

export function setListKind(d: AppData, listId: string, kind: SectionKind): AppData {
  return mapList(d, listId, (l) => ({ ...l, kind }));
}

export function setListIntro(d: AppData, listId: string, intro: string[]): AppData {
  return mapList(d, listId, (l) => ({ ...l, intro }));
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

/**
 * Swaps the sections of every starter subject (matched by name) for the current starter lines.
 * Subjects the teacher added, and all comments, stay as they are.
 */
export function resetStarterLists(d: AppData): AppData {
  const fresh = new Map(d.subjects.map((s) => [s.id, starterListsFor(s)]));
  const kept = d.lists.filter((l) => !fresh.get(l.subjectId));
  const added = d.subjects.flatMap((s) => fresh.get(s.id) ?? []);
  return { ...d, lists: [...kept, ...added] };
}

export function removeList(d: AppData, listId: string): AppData {
  return { ...d, lists: d.lists.filter((l) => l.id !== listId) };
}

export function addItem(d: AppData, listId: string, text: string): AppData {
  return mapList(d, listId, (l) => ({ ...l, items: [...l.items, { id: newId(), text: text.trim() }] }));
}

/** Section title used when an AI line is saved to a subject with no sections. */
export const AI_SECTION_TITLE = 'From Ask AI';

/** Saves a line to a section, or to a new "From Ask AI" section when there is none to pick. */
export function saveBankLine(d: AppData, subjectId: string, listId: string | null, text: string): AppData {
  if (listId && d.lists.some((l) => l.id === listId)) return addItem(d, listId, text);
  const id = newId();
  return addItem(addList(d, subjectId, AI_SECTION_TITLE, id), id, text);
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


export function setAiStyle(d: AppData, aiStyle: string): AppData {
  return { ...d, settings: { ...d.settings, aiStyle } };
}
