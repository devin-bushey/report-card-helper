export type Pronouns = 'he' | 'she' | 'they';

export interface Student {
  id: string;
  name: string;
  pronouns: Pronouns;
}

export interface Link {
  label: string;
  url: string;
}

export interface Subject {
  id: string;
  name: string;
  /** Links to the BC curriculum, shown above the comment lists. */
  links?: Link[];
}

export interface CommentItem {
  id: string;
  text: string;
}

export interface CommentList {
  id: string;
  subjectId: string;
  title: string;
  items: CommentItem[];
}

export interface AppData {
  version: 4;
  subjects: Subject[];
  lists: CommentList[];
  students: Student[];
  /** studentId -> subjectId -> comment text */
  comments: Record<string, Record<string, string>>;
  settings: {
    charLimit: number;
    /** Teacher's tone notes, added to every AI request. */
    aiStyle: string;
  };
}
