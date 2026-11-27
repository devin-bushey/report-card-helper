import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedData } from './seed';
import {
  addItem, addStudent, clearComments, getComment, moveSubject,
  parseData, removeStudent, removeSubject, setComment,
} from './store';
import type { AppData } from './types';

let d: AppData;
beforeEach(() => {
  d = addStudent(createSeedData(), '  Ava ');
});

describe('seed data', () => {
  const titles = (subjectName: string) => {
    const subject = d.subjects.find((s) => s.name === subjectName)!;
    return d.lists.filter((l) => l.subjectId === subject.id).map((l) => l.title);
  };

  it('has subjects with starter lists', () => {
    expect(d.subjects.map((s) => s.name)).toContain('Français');
    for (const s of d.subjects) {
      expect(d.lists.some((l) => l.subjectId === s.id && l.items.length > 0)).toBe(true);
    }
  });
  it('uses BC Curricular Competency headings', () => {
    expect(titles('Math')).toEqual([
      'Proficiency', 'Reasoning and analyzing', 'Understanding and solving',
      'Communicating and representing', 'Connecting and reflecting', 'Next steps',
    ]);
    expect(titles('English Language Arts')).toContain('Comprehend and connect');
  });
  it('uses the Core Competencies for General, with no proficiency list', () => {
    expect(titles('General')).toEqual(['Communication', 'Thinking', 'Personal and Social', 'Next steps', 'Closing']);
  });
  it('gives every graded subject the four proficiency levels', () => {
    for (const list of d.lists.filter((l) => l.title === 'Proficiency')) {
      expect(list.items.map((i) => i.text.split(' ')[2])).toEqual(['Emerging', 'Developing', 'Proficient', 'Extending']);
    }
  });
  it('links each subject to its BC curriculum pages', () => {
    const math = d.subjects.find((s) => s.name === 'Math')!;
    expect(math.links).toEqual([
      { label: 'Grade 2', url: 'https://curriculum.gov.bc.ca/curriculum/mathematics/2/core' },
      { label: 'Grade 3', url: 'https://curriculum.gov.bc.ca/curriculum/mathematics/3/core' },
    ]);
    const general = d.subjects.find((s) => s.name === 'General')!;
    expect(general.links?.map((l) => l.url)).toEqual([
      'https://curriculum.gov.bc.ca/competencies',
      'https://curriculum.gov.bc.ca/competencies/communication',
      'https://curriculum.gov.bc.ca/competencies/thinking',
      'https://curriculum.gov.bc.ca/competencies/personal-and-social',
    ]);
    expect(d.subjects.every((s) => s.links && s.links.length > 0)).toBe(true);
  });
  it('has no em dashes in starter lines', () => {
    expect(d.lists.flatMap((l) => l.items).some((i) => i.text.includes('\u2014'))).toBe(false);
  });
});

describe('students and comments', () => {
  it('trims names and defaults pronouns', () => {
    expect(d.students[0]).toMatchObject({ name: 'Ava', pronouns: 'they' });
  });
  it('stores comments per student and subject', () => {
    const [student] = d.students;
    const [math, sci] = d.subjects;
    d = setComment(d, student.id, math.id, 'Great work.');
    expect(getComment(d, student.id, math.id)).toBe('Great work.');
    expect(getComment(d, student.id, sci.id)).toBe('');
  });
  it('removing a student removes their comments', () => {
    const [student] = d.students;
    d = setComment(d, student.id, d.subjects[0].id, 'Hi');
    d = removeStudent(d, student.id);
    expect(d.students).toHaveLength(0);
    expect(d.comments[student.id]).toBeUndefined();
  });
  it('new term clears comments only', () => {
    d = setComment(d, d.students[0].id, d.subjects[0].id, 'Hi');
    const cleared = clearComments(d);
    expect(cleared.comments).toEqual({});
    expect(cleared.students).toHaveLength(1);
    expect(cleared.lists).toEqual(d.lists);
  });
});

describe('subjects', () => {
  it('removing a subject removes its lists and comments', () => {
    const subject = d.subjects[0];
    d = setComment(d, d.students[0].id, subject.id, 'Hi');
    d = removeSubject(d, subject.id);
    expect(d.subjects.find((s) => s.id === subject.id)).toBeUndefined();
    expect(d.lists.some((l) => l.subjectId === subject.id)).toBe(false);
    expect(d.comments[d.students[0].id][subject.id]).toBeUndefined();
  });
  it('moves subjects and ignores moves past the ends', () => {
    const [a, b] = d.subjects;
    expect(moveSubject(d, a.id, 1).subjects.slice(0, 2)).toEqual([b, a]);
    expect(moveSubject(d, a.id, -1)).toBe(d);
  });
});

describe('lists', () => {
  it('adds items to a list', () => {
    const list = d.lists[0];
    d = addItem(d, list.id, ' New line. ');
    expect(d.lists[0].items.at(-1)?.text).toBe('New line.');
  });
});

describe('saved data', () => {
  it('round-trips through JSON', () => {
    expect(parseData(JSON.stringify(d))).toEqual(d);
  });
  it('fills in curriculum links for subjects saved before links existed', () => {
    const old = { ...d, subjects: d.subjects.map(({ links: _links, ...s }) => s) };
    const loaded = parseData(JSON.stringify(old));
    expect(loaded.subjects).toEqual(d.subjects);
  });
  it('leaves subjects the teacher added without links', () => {
    const withCustom = { ...d, subjects: [...d.subjects, { id: 'x', name: 'Career Education' }] };
    expect(parseData(JSON.stringify(withCustom)).subjects.at(-1)).toEqual({ id: 'x', name: 'Career Education' });
  });
  it('rejects data in the wrong shape', () => {
    expect(() => parseData('{"hello":1}')).toThrow(/expected format/);
    expect(() => parseData('not json')).toThrow();
  });
});
