import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedData, DEFAULT_AI_STYLE } from './seed';
import {
  addItem, addList, addStudent, clearComments, getComment, moveList, moveSubject,
  parseData, removeStudent, removeSubject, setAiStyle, setComment,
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
  it('starts with Main Comment, which has no proficiency list or links', () => {
    expect(d.subjects[0]).toMatchObject({ name: 'Main Comment' });
    expect(d.subjects[0].links).toBeUndefined();
    expect(titles('Main Comment')).toEqual(['Opening', 'Overall progress', 'Highlights', 'Goals', 'Home support', 'Closing']);
  });
  it('includes Career Education and ADST before General', () => {
    expect(d.subjects.map((s) => s.name).slice(-3)).toEqual(['Career Education', 'ADST', 'General']);
    expect(titles('ADST')).toEqual(['Proficiency', 'Applied Design', 'Applied Skills', 'Applied Technologies', 'Next steps']);
    expect(d.subjects.find((s) => s.name === 'ADST')!.links?.[1].url).toBe('https://curriculum.gov.bc.ca/curriculum/adst/3/core');
    expect(d.subjects.find((s) => s.name === 'Career Education')!.links?.[0].url).toBe(
      'https://curriculum.gov.bc.ca/curriculum/career-education/2/core',
    );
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
    // Every subject except Main Comment, which has no curriculum page.
    expect(d.subjects.filter((s) => s.name !== 'Main Comment').every((s) => s.links && s.links.length > 0)).toBe(true);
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
  const sectionIds = (data: AppData, subjectId: string) => data.lists.filter((l) => l.subjectId === subjectId).map((l) => l.id);

  it('moves a section within its subject only', () => {
    const math = d.subjects.find((s) => s.name === 'Math')!;
    const [first, second, ...rest] = sectionIds(d, math.id);
    const moved = moveList(d, second, -1);
    expect(sectionIds(moved, math.id)).toEqual([second, first, ...rest]);
    // Other subjects are untouched.
    const others = (data: AppData) => data.lists.filter((l) => l.subjectId !== math.id);
    expect(others(moved)).toEqual(others(d));
  });
  it('ignores moves past the first or last section', () => {
    const math = d.subjects.find((s) => s.name === 'Math')!;
    const ids = sectionIds(d, math.id);
    expect(moveList(d, ids[0], -1)).toBe(d);
    expect(moveList(d, ids.at(-1)!, 1)).toBe(d);
  });
  it('adds a section with a given id at the end of the subject', () => {
    const math = d.subjects.find((s) => s.name === 'Math')!;
    d = addList(d, math.id, ' Work habits ', 'new-id');
    expect(sectionIds(d, math.id).at(-1)).toBe('new-id');
    expect(d.lists.at(-1)).toMatchObject({ id: 'new-id', title: 'Work habits', items: [] });
  });
  it('adds items to a list', () => {
    const list = d.lists[0];
    d = addItem(d, list.id, ' New line. ');
    expect(d.lists[0].items.at(-1)?.text).toBe('New line.');
  });
});

describe('saved data', () => {
  it('adds the default AI style notes to data saved before version 4', () => {
    const { aiStyle: _aiStyle, ...oldSettings } = d.settings;
    const loaded = parseData(JSON.stringify({ ...d, version: 3, settings: oldSettings }));
    expect(loaded.version).toBe(4);
    expect(loaded.settings).toEqual({ charLimit: 1000, aiStyle: DEFAULT_AI_STYLE });
    expect(loaded.subjects).toEqual(d.subjects);
  });
  it('keeps edited AI style notes, even blank ones', () => {
    expect(parseData(JSON.stringify(setAiStyle(d, 'Be brief.'))).settings.aiStyle).toBe('Be brief.');
    expect(parseData(JSON.stringify(setAiStyle(d, ''))).settings.aiStyle).toBe('');
  });
  it('round-trips through JSON', () => {
    expect(parseData(JSON.stringify(d))).toEqual(d);
  });
  it('fills in curriculum links for subjects saved before links existed', () => {
    const old = { ...d, subjects: d.subjects.map(({ links: _links, ...s }) => s) };
    const loaded = parseData(JSON.stringify(old));
    expect(loaded.subjects).toEqual(d.subjects);
  });
  it('leaves subjects the teacher added without links', () => {
    const withCustom = { ...d, subjects: [...d.subjects, { id: 'x', name: 'Library' }] };
    expect(parseData(JSON.stringify(withCustom)).subjects.at(-1)).toEqual({ id: 'x', name: 'Library' });
  });
  describe('upgrade from version 1', () => {
    const asV1 = (data: AppData, dropNames: string[]) => {
      const dropIds = new Set(data.subjects.filter((s) => dropNames.includes(s.name)).map((s) => s.id));
      return JSON.stringify({
        ...data,
        version: 1,
        subjects: data.subjects.filter((s) => !dropIds.has(s.id)),
        lists: data.lists.filter((l) => !dropIds.has(l.subjectId)),
      });
    };

    it('adds Career Education and ADST with their sections, before General', () => {
      const loaded = parseData(asV1(d, ['Career Education', 'ADST', 'Main Comment']));
      expect(loaded.version).toBe(4);
      expect(loaded.subjects[0].name).toBe('Main Comment');
      expect(loaded.subjects.map((s) => s.name).slice(-3)).toEqual(['Career Education', 'ADST', 'General']);
      const adst = loaded.subjects.find((s) => s.name === 'ADST')!;
      expect(loaded.lists.filter((l) => l.subjectId === adst.id).map((l) => l.title)).toContain('Applied Design');
      // Students and comments are kept.
      expect(loaded.students).toEqual(d.students);
    });
    it('does not duplicate a subject the teacher already added', () => {
      const loaded = parseData(asV1(d, ['ADST']));
      expect(loaded.subjects.filter((s) => s.name === 'Career Education')).toHaveLength(1);
      expect(loaded.subjects.filter((s) => s.name === 'ADST')).toHaveLength(1);
    });
    it('adds Main Comment first when upgrading from version 2', () => {
      const v2 = JSON.parse(asV1(d, ['Main Comment']));
      const loaded = parseData(JSON.stringify({ ...v2, version: 2 }));
      expect(loaded.version).toBe(4);
      expect(loaded.subjects.map((s) => s.name)).toEqual(d.subjects.map((s) => s.name));
      const main = loaded.subjects[0];
      expect(loaded.lists.filter((l) => l.subjectId === main.id).map((l) => l.title)[0]).toBe('Opening');
    });
    it('rejects data from a newer version', () => {
      expect(() => parseData(JSON.stringify({ ...d, version: 99 }))).toThrow(/expected format/);
    });
    it('does not re-add a subject removed after upgrading', () => {
      const upgraded = parseData(asV1(d, ['Career Education', 'ADST']));
      const adst = upgraded.subjects.find((s) => s.name === 'ADST')!;
      const removed = removeSubject(upgraded, adst.id);
      expect(parseData(JSON.stringify(removed)).subjects.some((s) => s.name === 'ADST')).toBe(false);
    });
  });
  it('rejects data in the wrong shape', () => {
    expect(() => parseData('{"hello":1}')).toThrow(/expected format/);
    expect(() => parseData('not json')).toThrow();
  });
});
