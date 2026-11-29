export type Pronouns = 'he' | 'she' | 'they';

/** Provincial Proficiency Scale (K-9), plus IE for Insufficient Evidence. */
export const LEVELS = [
  { id: 'emerging', label: 'Emerging', code: 'EMG' },
  { id: 'developing', label: 'Developing', code: 'DEV' },
  { id: 'proficient', label: 'Proficient', code: 'PRF' },
  { id: 'extending', label: 'Extending', code: 'EXT' },
  { id: 'ie', label: 'Insufficient Evidence', code: 'IE' },
] as const;

export type Level = (typeof LEVELS)[number]['id'];

/** How far along one student's comment for one subject is. */
export type Status = 'empty' | 'started' | 'done';

export const findLevel = (id: Level | undefined) => LEVELS.find((l) => l.id === id);

export interface Student {
  id: string;
  name: string;
  pronouns: Pronouns;
}

export interface Subject {
  id: string;
  name: string;
  /** Gets a Proficiency Scale level. False for the overall comment. */
  graded: boolean;
}

export interface CommentItem {
  id: string;
  text: string;
}

/**
 * How a clicked line goes into the comment.
 * sentences: joins the current paragraph. paragraph: starts its own paragraph.
 * list: a bullet, with the section's intro lines added above the first one.
 */
export type SectionKind = 'sentences' | 'paragraph' | 'list';

export interface CommentList {
  id: string;
  subjectId: string;
  title: string;
  kind: SectionKind;
  /** List sections only: lines added once above the bullets, e.g. "{name} is able to:" and "Writing:". */
  intro: string[];
  items: CommentItem[];
}

/** studentId -> subjectId -> value */
export type ByStudent<T> = Record<string, Record<string, T>>;

/** A finished term. No longer created or shown; kept so older saves load unchanged. */
export interface PastTerm {
  id: string;
  name: string;
  comments: ByStudent<string>;
  levels: ByStudent<Level>;
}

export interface AppData {
  version: 9;
  subjects: Subject[];
  lists: CommentList[];
  students: Student[];
  comments: ByStudent<string>;
  levels: ByStudent<Level>;
  /**
   * The comment as it was when marked done, by the teacher or by copying. Present means done.
   * Editing keeps it done, and the difference shows the comment changed since.
   */
  done: ByStudent<string>;
  /** Newest first. */
  pastTerms: PastTerm[];
  settings: {
    /** Teacher's tone notes, added to every AI request. */
    aiStyle: string;
  };
}
