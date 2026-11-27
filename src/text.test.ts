import { describe, expect, it } from 'vitest';
import { anonymize, appendLine, fillName, isUsed, removeLine, restoreName, STUDENT_PLACEHOLDER } from './text';

describe('fillName', () => {
  it('replaces every {name} token, any case', () => {
    expect(fillName('{name} reads. Next, {Name} will write.', 'Ava')).toBe('Ava reads. Next, Ava will write.');
  });
});

describe('appendLine', () => {
  it('uses the line as-is for an empty comment', () => {
    expect(appendLine('  ', 'Ava reads.')).toBe('Ava reads.');
  });
  it('adds a space between sentences', () => {
    expect(appendLine('Ava reads.', 'Ava writes.')).toBe('Ava reads. Ava writes.');
  });
  it('does not double up whitespace', () => {
    expect(appendLine('Ava reads.\n', 'Ava writes.')).toBe('Ava reads.\nAva writes.');
  });
});

describe('isUsed', () => {
  it('detects a line already in the comment', () => {
    expect(isUsed('Ava reads. Ava writes.', 'Ava writes.')).toBe(true);
    expect(isUsed('Ava reads.', 'Ava writes.')).toBe(false);
  });
});

describe('anonymize / restoreName', () => {
  it('removes the name and puts it back', () => {
    const text = "Ava reads well. Ava's writing is improving.";
    const hidden = anonymize(text, 'Ava');
    expect(hidden).toBe(`${STUDENT_PLACEHOLDER} reads well. ${STUDENT_PLACEHOLDER}'s writing is improving.`);
    expect(hidden).not.toContain('Ava');
    expect(restoreName(hidden, 'Ava')).toBe(text);
  });
  it('handles accented names', () => {
    expect(anonymize('Zoé reads. Zoé writes.', 'Zoé')).toBe('[Student] reads. [Student] writes.');
  });
  it('does not touch the name inside other words', () => {
    expect(anonymize('Al always tries.', 'Al')).toBe('[Student] always tries.');
  });
  it('handles names with regex characters', () => {
    expect(anonymize('J.P. reads.', 'J.P.')).toBe('[Student] reads.');
  });
});

describe('removeLine', () => {
  it('removes a line from the middle and fixes spacing', () => {
    expect(removeLine('Ava reads. Ava writes. Ava draws.', 'Ava writes.')).toBe('Ava reads. Ava draws.');
  });
  it('removes the only line', () => {
    expect(removeLine('Ava reads.', 'Ava reads.')).toBe('');
  });
  it('leaves the comment alone when the line is missing', () => {
    expect(removeLine('Ava reads.', 'Ava writes.')).toBe('Ava reads.');
  });
  it('keeps line breaks', () => {
    expect(removeLine('Ava reads.\nAva writes. Ava draws.', 'Ava writes.')).toBe('Ava reads.\nAva draws.');
  });
});
