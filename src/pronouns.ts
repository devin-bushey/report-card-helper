import { swapName } from './text';
import type { Pronouns, Student } from './types';

type Role = 'subject' | 'object' | 'det' | 'pron' | 'refl';

const FORMS: Record<Pronouns, Record<Role, string>> = {
  she: { subject: 'she', object: 'her', det: 'her', pron: 'hers', refl: 'herself' },
  he: { subject: 'he', object: 'him', det: 'his', pron: 'his', refl: 'himself' },
  they: { subject: 'they', object: 'them', det: 'their', pron: 'theirs', refl: 'themselves' },
};

const WORD = /\p{L}+(?:['’]\p{L}+)?/gu;
const words = (s: string) => new Set(s.split(' '));

// "her" before one of these, or before punctuation, means "him" ("support her to"), not "his" ("her work").
const AFTER_OBJECT = words(
  "to and or but so with in on at for by from of as when while if because than that this these those the a an into " +
    'through during about up out back again too also well now here there learn grow be become feel think see know find ' +
    'understand try read write stay focus keep explore build develop continue reach share check plan practise practice',
);
const MODALS = words("can could will would shall should may might must cannot can't couldn't won't wouldn't shouldn't");
const PAST = words(
  "made took wrote came went got gave found began grew knew saw thought brought chose built felt kept left led met ran " +
    "sat spoke stood taught told understood won drew became did didn't had said sang swam threw caught bought fought " +
    'held heard lost meant paid sent spent overcame',
);
// Words that can sit between "she" and her verb.
const ADVERBS = words('also always often sometimes usually still never now even already just then almost seldom');
const LY_VERBS = words('apply rely reply supply multiply comply');
// Words after "they" that are not verbs, so they are left alone.
const NOT_VERBS = words('and or but nor so who that which to too all both each not themselves');
const SINGULAR_VERBS: Record<string, string> = {
  is: 'are', was: 'were', has: 'have', does: 'do',
  "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't", "doesn't": "don't",
};
const PLURAL_VERBS = Object.fromEntries(Object.entries(SINGULAR_VERBS).map(([s, p]) => [p, s]));
// "she's been" is "she has been", so it becomes "they've been".
const AFTER_HAS = words('been got gotten had done made shown grown become learned learnt');

/** "she works" to "they work". */
function toPlural(verb: string): string {
  if (SINGULAR_VERBS[verb]) return SINGULAR_VERBS[verb];
  if (!/[^s]s$/.test(verb)) return verb;
  if (verb.endsWith('ies')) return verb.slice(0, -3) + 'y';
  if (/(ss|sh|ch|x|z|o)es$/.test(verb)) return verb.slice(0, -2);
  return verb.slice(0, -1);
}

/** "they work" to "she works". */
function toSingular(verb: string): string {
  if (PLURAL_VERBS[verb]) return PLURAL_VERBS[verb];
  if (MODALS.has(verb) || PAST.has(verb) || verb.endsWith('ed') || /[^s]s$/.test(verb) || verb.includes("'")) return verb;
  if (/[^aeiou]y$/.test(verb)) return verb.slice(0, -1) + 'ies';
  if (/(s|sh|ch|x|z|o)$/.test(verb)) return verb + 'es';
  return verb + 's';
}

const isAdverb = (w: string) => ADVERBS.has(w) || (w.length > 4 && w.endsWith('ly') && !LY_VERBS.has(w));

function roleOf(base: string, contracted: boolean, from: Pronouns, after: string | null): Role | null {
  const f = FORMS[from];
  if (base === f.subject) return 'subject';
  if (contracted) return null;
  if (base === f.refl || (from === 'they' && base === 'themself')) return 'refl';
  if (from === 'she' && base === 'her') return after === null || AFTER_OBJECT.has(after) ? 'object' : 'det';
  if (from === 'he' && base === 'his') return after === null ? 'pron' : 'det';
  if (base === f.object) return 'object';
  if (base === f.det) return 'det';
  if (base === f.pron) return 'pron';
  return null;
}

/**
 * Rewrites a comment's pronouns from one student's to another's, with the verb after "she" or "they"
 * changed to match ("she is" to "they are"). Keeps capitals and curly apostrophes.
 */
export function swapPronouns(text: string, from: Pronouns, to: Pronouns): string {
  if (from === to) return text;
  const found = [...text.matchAll(WORD)];
  const norm = (i: number) => found[i][0].toLowerCase().replace(/’/g, "'");
  /** The next word's index, unless punctuation comes first. Bold markers don't count. */
  const nextIndex = (i: number) => {
    const w = found[i + 1];
    if (!w || !/^[\s*]*$/.test(text.slice(found[i].index + found[i][0].length, w.index))) return null;
    return i + 1;
  };
  const changed = new Map<number, string>();
  const set = (i: number, word: string) => {
    const orig = found[i][0];
    let out = orig.includes('’') ? word.replace(/'/g, '’') : word;
    if (orig[0] !== orig[0].toLowerCase()) out = out[0].toUpperCase() + out.slice(1);
    if (out !== orig) changed.set(i, out);
  };
  const verbsChange = (from === 'they') !== (to === 'they');

  found.forEach((_, i) => {
    const [base, suffix] = norm(i).split("'");
    const n = nextIndex(i);
    const after = n === null ? null : norm(n);
    const role = roleOf(base, suffix !== undefined, from, after);
    if (!role) return;

    if (suffix !== undefined) {
      let end = suffix;
      if (verbsChange && to === 'they' && suffix === 's') end = after && AFTER_HAS.has(after) ? 've' : 're';
      if (verbsChange && from === 'they' && (suffix === 're' || suffix === 've')) end = 's';
      set(i, `${FORMS[to][role]}'${end}`);
      return;
    }
    set(i, FORMS[to][role]);

    if (role !== 'subject' || !verbsChange) return;
    // Change the verb after the subject, skipping up to two adverbs ("she also always shows").
    let j = n;
    for (let skipped = 0; j !== null && isAdverb(norm(j)) && skipped < 2; skipped++) j = nextIndex(j);
    if (j === null || NOT_VERBS.has(norm(j)) || isAdverb(norm(j))) return;
    set(j, to === 'they' ? toPlural(norm(j)) : toSingular(norm(j)));
  });

  if (!changed.size) return text;
  let out = '';
  let at = 0;
  found.forEach((m, i) => {
    const word = changed.get(i);
    if (word === undefined) return;
    out += text.slice(at, m.index) + word;
    at = m.index + m[0].length;
  });
  return out + text.slice(at);
}

// What each word in a pronoun token means. Null words ("her", "pronoun") are worked out from the next word.
const TOKEN_ROLES: Record<string, Role | null> = {
  they: 'subject', he: 'subject', she: 'subject',
  them: 'object', him: 'object',
  their: 'det', his: 'det',
  theirs: 'pron', hers: 'pron',
  themselves: 'refl', themself: 'refl', himself: 'refl', herself: 'refl',
  her: null, pronoun: null, pronouns: null,
};
const PRONOUN_TOKEN = /\{([a-z]+(?:\/[a-z]+)*)\}(?:(\s+)(\p{L}+(?:['’]\p{L}+)?))?/giu;
const SENTENCE_START = /(^|[.!?]\s+|\n)\s*(?:[-•]\s+)?(?:\*\*)?$/;

/**
 * Fills {name} and pronoun tokens for one student. Takes {their}, {them}, {themselves}, words like
 * {her} or {his/her}, and {pronoun}, which becomes "she" at the start of a sentence, "her" before a
 * noun ("{pronoun} writing") and "her" as an object ("support {pronoun} to"). The verb after a subject
 * is matched ("{pronoun} is" to "they are"). A capital in the token, or a sentence start, keeps a capital.
 */
export function fillLine(text: string, name: string, pronouns: Pronouns = 'they'): string {
  return text
    .replace(/\{name\}/gi, name.trim() || 'Student')
    .replace(PRONOUN_TOKEN, (match, inner: string, gap: string | undefined, next: string | undefined, at: number) => {
      const parts = inner.toLowerCase().split('/');
      if (!parts.every((w) => w in TOKEN_ROLES)) return match;
      const first = parts[0];
      const after = next ? next.toLowerCase().replace(/’/g, "'") : null;
      const atStart = SENTENCE_START.test(text.slice(0, at));
      let role = TOKEN_ROLES[first];
      if (role === 'det' && first === 'his' && after === null) role = 'pron';
      if (!role) {
        if (first.startsWith('pronoun') && atStart) role = 'subject';
        else role = after === null || AFTER_OBJECT.has(after) ? 'object' : 'det';
      }
      let word = FORMS[pronouns][role];
      if (atStart || inner[0] !== inner[0].toLowerCase()) word = word[0].toUpperCase() + word.slice(1);
      if (!next || !after) return word;

      let verb = next;
      const tokenPlural = first === 'they';
      if (role === 'subject' && tokenPlural !== (pronouns === 'they') && !NOT_VERBS.has(after) && !isAdverb(after)) {
        verb = pronouns === 'they' ? toPlural(after) : toSingular(after);
        if (next.includes('’')) verb = verb.replace(/'/g, '’');
        if (next[0] !== next[0].toLowerCase()) verb = verb[0].toUpperCase() + verb.slice(1);
        if (verb.toLowerCase() === after) verb = next;
      }
      return word + gap + verb;
    });
}

const PRONOUN_SETS: Record<Pronouns, Set<string>> = {
  she: words('she her hers herself'),
  he: words('he him his himself'),
  they: words('they them their theirs themselves themself'),
};

/**
 * The pronouns a comment uses for someone else: the set it uses most, when it never uses this
 * student's own. "They" for classmates in a comment that also says "she" doesn't count.
 */
function otherPronouns(text: string, own: Pronouns): Pronouns | null {
  const counts: Record<Pronouns, number> = { she: 0, he: 0, they: 0 };
  for (const [w] of text.matchAll(WORD)) {
    const base = w.toLowerCase().replace(/’/g, "'").split("'")[0];
    for (const p of ['she', 'he', 'they'] as const) if (PRONOUN_SETS[p].has(base)) counts[p]++;
  }
  if (counts[own]) return null;
  const best = (['she', 'he', 'they'] as const).reduce((a, b) => (counts[b] > counts[a] ? b : a));
  return counts[best] ? best : null;
}

const countName = (text: string, name: string) => (name ? swapName(text, name, '\u0000', true).split('\u0000').length - 1 : 0);

/** "ava mae" to "Ava Mae". Leaves the rest of each word alone, so "McKenzie" stays. */
const capitalize = (name: string) => name.replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());

/**
 * For a comment pasted from another student: puts in this student's name, capitalized, and pronouns.
 * Finds the other student by their name in the class list (any case), or else by pronouns that aren't
 * this student's. Also capitalizes this student's own name. Returns null when there is nothing to change.
 */
export function fixNameAndPronouns(text: string, student: Student, classmates: Student[]): string | null {
  const name = capitalize(student.name.trim());
  let from: Student | null = null;
  let most = 0;
  for (const s of classmates) {
    const other = s.name.trim();
    if (s.id === student.id || !other || other.toLowerCase() === name.toLowerCase()) continue;
    const n = countName(text, other);
    if (n > most) [from, most] = [s, n];
  }
  let out = name ? swapName(text, name, name, true) : text;
  if (from) out = swapPronouns(swapName(out, from.name.trim(), name, true), from.pronouns, student.pronouns);
  else {
    const other = otherPronouns(out, student.pronouns);
    if (other) out = swapPronouns(out, other, student.pronouns);
  }
  return out === text ? null : out;
}
