import { swapName } from './text';
import type { Pronouns, Student } from './types';

type Role = 'subject' | 'object' | 'det' | 'pron' | 'refl';

const FORMS: Record<Pronouns, Record<Role, string>> = {
  she: { subject: 'she', object: 'her', det: 'her', pron: 'hers', refl: 'herself' },
  he: { subject: 'he', object: 'him', det: 'his', pron: 'his', refl: 'himself' },
  they: { subject: 'they', object: 'them', det: 'their', pron: 'theirs', refl: 'themselves' },
};

export const PRONOUN_LABELS: Record<Pronouns, string> = { she: 'she/her', he: 'he/him', they: 'they/them' };

/** A word, or a {token} such as {name} or {his/her}. */
const WORD = /\{[\p{L}'’/]+\}|\p{L}+(?:['’]\p{L}+)?/gu;
const words = (s: string) => new Set(s.split(' '));

// "her" before one of these, or before punctuation, means "him" ("support her to"), not "his" ("her work").
const AFTER_OBJECT = words(
  "to and or but so with in on at for by from of as when while if because than that this these those the a an into " +
    'through during about up out back again too also well now here there learn grow be become feel think see know find ' +
    'understand try read write stay focus keep explore build develop continue reach share check plan practise practice',
);
// "help her finish", "let her choose": "her" after these, before a verb, is "him".
const LET_VERBS = words('let lets letting help helps helped helping watch watches watched watching');
const MODALS = words("can could will would shall should may might must cannot can't couldn't won't wouldn't shouldn't");
const PAST = words(
  "made took wrote came went got gave found began grew knew saw thought brought chose built felt kept left led met ran " +
    "sat spoke stood taught told understood won drew became did didn't had said sang swam threw caught bought fought " +
    'held heard lost meant paid sent spent overcame',
);
// Common verbs in report cards, in the "they" form. Used to spot a second verb ("listens and shares").
const VERBS = words(
  'share work listen participate demonstrate show take use read write ask answer contribute complete follow help ' +
    'enjoy explain make need try seek apply solve speak learn love like think create build practise practice engage ' +
    'persevere express communicate collaborate cooperate stay keep remain continue strive put lift raise treat include ' +
    'encourage support offer bring give get find look begin start finish manage organize organise plan reflect set meet ' +
    'exceed approach tackle attempt challenge choose come go grow improve develop add count compare identify describe ' +
    'recognize recognise understand know remember recall connect relate respect care play draw sing move run jump throw ' +
    'catch dance paint design measure estimate calculate sort spell sound blend print form produce present perform lead ' +
    'model display transition adapt adjust accept respond react handle cope wait sit focus concentrate struggle benefit ' +
    'require rely depend want hope wish appear seem feel become thrive shine excel value welcome lift notice consider ' +
    'discuss explore question wonder predict infer summarize summarise retell edit revise check include invite lend ' +
    'volunteer celebrate brighten push blossom flourish',
);
// Words that can sit between "she" and her verb.
const ADVERBS = words('also always often sometimes usually still never now even already just then almost seldom');
const LY_VERBS = words('apply rely reply supply multiply comply');
// Words after "they" that are not verbs, so they are left alone.
const NOT_VERBS = words('and or but nor so who that which to too all both each not themselves');
// A second verb is only looked for until one of these starts a new clause.
const CLAUSE_STOP = words(
  'who whom whose which that when while because if since although though where unless until whereas i we you he she they it',
);
const JOINERS = words('and or but yet then');
// Words that start what comes after a verb ("pushes herself"), so an unknown word before them is a verb.
const OBJECT_START = words('her his their him them herself himself themselves');
// Words before "{pronoun}" that can start a clause, so a verb after it makes it "she".
const CLAUSE_START = words(
  'and but so because when while if as since although though that how what where why until unless once before after whenever',
);
// Words for other people. "Their" after one of these is about them, not a "they" student.
const GROUP = words(
  'students class classmates peers friends others everyone everybody groups partners people children kids learners ' +
    'families parents teachers teams members buddies',
);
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
  if (VERBS.has(verb) || !/[^s]s$/.test(verb)) return verb;
  if (verb === 'focuses') return 'focus';
  if (verb.endsWith('ies')) return verb.slice(0, -3) + 'y';
  if (/(ss|sh|ch|x|z|o)es$/.test(verb)) return verb.slice(0, -2);
  return verb.slice(0, -1);
}

/** "they work" to "she works". */
function toSingular(verb: string): string {
  if (PLURAL_VERBS[verb]) return PLURAL_VERBS[verb];
  if (!VERBS.has(verb) && (MODALS.has(verb) || PAST.has(verb) || verb.endsWith('ed') || /[^s]s$/.test(verb) || verb.includes("'"))) return verb;
  if (/[^aeiou]y$/.test(verb)) return verb.slice(0, -1) + 'ies';
  if (/(s|sh|ch|x|z|o)$/.test(verb)) return verb + 'es';
  return verb + 's';
}

const isAdverb = (w: string) => ADVERBS.has(w) || (w.length > 4 && w.endsWith('ly') && !LY_VERBS.has(w));
const isSingularVerb = (w: string) => w in SINGULAR_VERBS || (/[^s]s$/.test(w) && VERBS.has(toPlural(w)));
const isPluralVerb = (w: string) => w in PLURAL_VERBS || VERBS.has(w);
const looksLikeVerb = (w: string) =>
  isSingularVerb(w) || isPluralVerb(w) || MODALS.has(w) || PAST.has(w) || /ed$/.test(w) || /^[a-z]+'(s|re|ve|ll|d)$/.test(w);

/** The words of a text, with edits collected by index and applied at the end. */
class Words {
  readonly found: RegExpMatchArray[];
  private readonly edits = new Map<number, string>();

  constructor(readonly text: string) {
    this.found = [...text.matchAll(WORD)];
  }

  get length() {
    return this.found.length;
  }

  raw(i: number) {
    return this.found[i][0];
  }

  norm(i: number) {
    return this.raw(i).toLowerCase().replace(/’/g, "'");
  }

  /** The text between word i and the next one. */
  gapAfter(i: number) {
    const m = this.found[i];
    const end = this.found[i + 1]?.index ?? this.text.length;
    return this.text.slice((m.index ?? 0) + m[0].length, end);
  }

  /** The next word's index, unless punctuation comes first. Bold markers don't count. */
  next(i: number | null): number | null {
    if (i === null || i + 1 >= this.length || !/^[\s*]*$/.test(this.gapAfter(i))) return null;
    return i + 1;
  }

  prev(i: number): number | null {
    if (i === 0 || !/^[\s*]*$/.test(this.gapAfter(i - 1))) return null;
    return i - 1;
  }

  /** The end of a sentence, or a line, comes after word i. */
  endsSentence(i: number) {
    return /[.!?;:\n]/.test(this.gapAfter(i));
  }

  /** Replaces a word, keeping its capital and curly apostrophe. */
  set(i: number, word: string) {
    const orig = this.raw(i);
    let out = orig.includes('’') ? word.replace(/'/g, '’') : word;
    if (orig[0] !== orig[0].toLowerCase()) out = out[0].toUpperCase() + out.slice(1);
    if (out !== orig) this.edits.set(i, out);
  }

  /** Replaces a word exactly. */
  put(i: number, text: string) {
    this.edits.set(i, text);
  }

  apply(): string {
    if (!this.edits.size) return this.text;
    let out = '';
    let at = 0;
    this.found.forEach((m, i) => {
      const word = this.edits.get(i);
      if (word === undefined) return;
      out += this.text.slice(at, m.index ?? 0) + word;
      at = (m.index ?? 0) + m[0].length;
    });
    return out + this.text.slice(at);
  }
}

const skipAdverbs = (w: Words, start: number | null) => {
  let j = start;
  for (let skipped = 0; j !== null && isAdverb(w.norm(j)) && skipped < 2; skipped++) j = w.next(j);
  return j;
};

/**
 * Makes the verbs after a subject at i agree with it: the verb right after ("she also shows"),
 * unless the subject is a contraction, and later verbs joined to it ("listens and shares").
 */
function agree(w: Words, i: number, plural: boolean, contracted: boolean) {
  const convert = (j: number) => w.set(j, plural ? toPlural(w.norm(j)) : toSingular(w.norm(j)));
  let from = i;
  if (!contracted) {
    const j = skipAdverbs(w, w.next(i));
    if (j === null || NOT_VERBS.has(w.norm(j)) || isAdverb(w.norm(j))) return;
    convert(j);
    from = j;
  }
  for (let k = from; k + 1 < w.length && !w.endsSentence(k); ) {
    k++;
    const word = w.norm(k);
    if (CLAUSE_STOP.has(word)) return;
    if (!JOINERS.has(word)) continue;
    const v = skipAdverbs(w, w.next(k));
    if (v === null) continue;
    const verb = w.norm(v);
    const o = w.next(v);
    const objectAfter = o !== null && OBJECT_START.has(w.norm(o));
    const singular = isSingularVerb(verb) || (objectAfter && /[^s]s$/.test(verb));
    const base = isPluralVerb(verb) || (objectAfter && !/s$/.test(verb) && !verb.endsWith('ed') && !verb.endsWith('ing'));
    if (plural ? singular : base) convert(v);
    k = v;
  }
}

/** "her" as "him" ("support her to") or as "his" ("her work"). */
function objectOrDet(prev: string | null, after: string | null): 'object' | 'det' {
  if (after === null || AFTER_OBJECT.has(after)) return 'object';
  if (prev && LET_VERBS.has(prev) && VERBS.has(after)) return 'object';
  return 'det';
}

function roleOf(base: string, contracted: boolean, from: Pronouns, prev: string | null, after: string | null): Role | null {
  const f = FORMS[from];
  if (base === f.subject) return 'subject';
  if (contracted) return null;
  if (base === f.refl || (from === 'they' && base === 'themself')) return 'refl';
  if (from === 'she' && base === 'her') return objectOrDet(prev, after);
  if (from === 'he' && base === 'his') return after === null ? 'pron' : 'det';
  if (base === f.object) return 'object';
  if (base === f.det) return 'det';
  if (base === f.pron) return 'pron';
  return null;
}

/**
 * Whether a "they" word at i is about a group ("students built their skills") and not the student.
 * Looks back in its sentence for the nearest group word or the student. With neither, uses what the
 * sentence before starts with ("Students read. They..."), and so on, within the line.
 */
function aboutGroup(w: Words, i: number, nameWords: Set<string>): boolean {
  const referent = (j: number) => {
    const word = w.norm(j);
    if (GROUP.has(word)) return 'group';
    if (nameWords.has(word) || word === '{name}' || /^(she|he)('|$)/.test(word)) return 'student';
    return null;
  };
  let j = i - 1;
  // This sentence: the nearest one.
  for (; j >= 0 && !w.endsSentence(j); j--) {
    const r = referent(j);
    if (r) return r === 'group';
  }
  // Earlier sentences: the first one in each.
  while (j >= 0 && !w.gapAfter(j).includes('\n')) {
    let first: string | null = null;
    for (; j >= 0; j--) {
      first = referent(j) ?? first;
      if (j === 0 || w.endsSentence(j - 1)) break;
    }
    if (first) return first === 'group';
    j--;
  }
  return false;
}

/**
 * Rewrites a comment's pronouns from one student's to another's, with verbs changed to match
 * ("she is" to "they are", "listens and shares" to "listen and share"). Keeps capitals and curly
 * apostrophes. When moving away from "they", leaves "their" alone where it is about a group, like
 * "students"; give the student's name to help tell.
 */
export function swapPronouns(text: string, from: Pronouns, to: Pronouns, name = ''): string {
  if (from === to) return text;
  const w = new Words(text);
  const nameWords = new Set(name.toLowerCase().split(/\s+/).filter(Boolean));
  const verbsChange = (from === 'they') !== (to === 'they');

  for (let i = 0; i < w.length; i++) {
    const [base, suffix] = w.norm(i).split("'");
    const n = w.next(i);
    const p = w.prev(i);
    const after = n === null ? null : w.norm(n);
    const role = roleOf(base, suffix !== undefined, from, p === null ? null : w.norm(p), after);
    if (!role) continue;
    if (from === 'they' && aboutGroup(w, i, nameWords)) continue;

    if (suffix !== undefined) {
      let end = suffix;
      if (verbsChange && to === 'they' && suffix === 's') end = after && AFTER_HAS.has(after) ? 've' : 're';
      if (verbsChange && from === 'they' && (suffix === 're' || suffix === 've')) end = 's';
      w.set(i, `${FORMS[to][role]}'${end}`);
    } else w.set(i, FORMS[to][role]);

    if (role === 'subject' && verbsChange) agree(w, i, to === 'they', suffix !== undefined);
  }
  return w.apply();
}

// The roles each word in a pronoun token can have. A token with several words ("his/her") takes the
// roles they share.
const TOKEN_ROLES: Record<string, Role[]> = {
  they: ['subject'], he: ['subject'], she: ['subject'],
  them: ['object'], him: ['object'],
  their: ['det'], his: ['det', 'pron'], her: ['object', 'det'],
  theirs: ['pron'], hers: ['pron'],
  themselves: ['refl'], themself: ['refl'], himself: ['refl'], herself: ['refl'],
  pronoun: ['subject', 'object', 'det'], pronouns: ['subject', 'object', 'det'],
};
const TOKEN = /^\{([a-z]+(?:\/[a-z]+)*)(?:'(s|re|ve|ll|d))?\}$/i;
const SENTENCE_START = /(^|[.!?]\s+|\n)\s*(?:[-•]\s+)?(?:\*\*)?$/;
// "he/she", "his or her", "s/he" typed as plain words become tokens.
const PRONOUN_WORD = 'he|she|his|her|him|hers|himself|herself';
const PRONOUN_PAIR = new RegExp(
  `(?<![\\p{L}{/])(?:s/he|(?:${PRONOUN_WORD})(?:(?:\\s*/\\s*|\\s+or\\s+)(?:${PRONOUN_WORD}))+)(?![\\p{L}/}])`,
  'giu',
);

const PRONOUN_SETS: Record<Pronouns, Set<string>> = {
  she: words('she her hers herself'),
  he: words('he him his himself'),
  they: words('they them their theirs themselves themself'),
};

/** How many words from each pronoun set a text uses. Tokens don't count. */
function countPronouns(text: string): Record<Pronouns, number> {
  const counts: Record<Pronouns, number> = { she: 0, he: 0, they: 0 };
  for (const [w] of text.matchAll(WORD)) {
    const base = w.toLowerCase().replace(/’/g, "'").split("'")[0];
    for (const p of ['she', 'he', 'they'] as const) if (PRONOUN_SETS[p].has(base)) counts[p]++;
  }
  return counts;
}

/**
 * The pronouns a comment uses for its student, who should use `expected`. "She" or "he" win when the
 * comment uses only one of them, since "they" is the default and also used for classmates. With
 * `orThey`, a comment with no "she" or "he" that uses "they" counts as "they".
 */
export function pronounsUsed(text: string, expected: Pronouns, orThey = false): Pronouns {
  const c = countPronouns(text);
  if (expected !== 'they' && c[expected]) return expected;
  if (c.she && !c.he) return 'she';
  if (c.he && !c.she) return 'he';
  if (orThey && !c.she && !c.he && c.they) return 'they';
  return expected;
}

/**
 * Fills {name} and pronoun tokens for one student. Takes {they}, {them}, {their}, {theirs},
 * {themselves}, the he and she words ({her}, {his/her}, {He/She}), contractions ({they're}) and
 * {pronoun}, which becomes "she" as a subject, "her" before a noun ("{pronoun} writing") and "her"
 * as an object ("support {pronoun} to"). Verbs after a subject are matched ("{they} are" to "she is").
 * "he/she" or "his or her" typed as plain words work too, and a line written with plain "she" or "he"
 * words is changed to the student's pronouns. A capital in the token, or a sentence start, keeps a capital.
 */
export function fillLine(text: string, name: string, pronouns: Pronouns = 'they'): string {
  let src = text.replace(PRONOUN_PAIR, (m) => {
    if (/^s\/he$/i.test(m)) return `{${m.slice(2)}}`;
    const parts = m.split(/\s*\/\s*|\s+or\s+/i);
    const both = parts.some((p) => PRONOUN_SETS.she.has(p.toLowerCase())) && parts.some((p) => PRONOUN_SETS.he.has(p.toLowerCase()));
    return both ? `{${parts.join('/')}}` : m;
  });
  // Lines written for one student, with plain "she" or "he" words.
  const c = countPronouns(src);
  const plain: Pronouns | null = c.she && !c.he ? 'she' : c.he && !c.she ? 'he' : null;
  if (plain && plain !== pronouns) src = swapPronouns(src, plain, pronouns);

  const w = new Words(src);
  for (let i = 0; i < w.length; i++) {
    const raw = w.raw(i);
    if (!raw.startsWith('{')) continue;
    if (raw.toLowerCase() === '{name}') {
      w.put(i, name.trim() || 'Student');
      continue;
    }
    const m = TOKEN.exec(raw.replace(/’/g, "'"));
    if (!m) continue;
    const parts = m[1].toLowerCase().split('/');
    if (!parts.every((p) => p in TOKEN_ROLES)) continue;
    const suffix = m[2]?.toLowerCase();

    let roles = parts.map((p) => TOKEN_ROLES[p]).reduce((a, b) => a.filter((r) => b.includes(r)));
    // "him/herself": the last word says what it is.
    if (!roles.length) roles = TOKEN_ROLES[parts[parts.length - 1]];
    if (suffix) roles = ['subject'];
    const n = w.next(i);
    const p = w.prev(i);
    const after = n === null ? null : w.norm(n);
    const prev = p === null ? null : w.norm(p);
    const atStart = SENTENCE_START.test(src.slice(0, w.found[i].index ?? 0));

    let role: Role = roles[0];
    if (roles.length > 1) {
      const clauseStart = (prev !== null && CLAUSE_START.has(prev)) || (i > 0 && /[,;—–]\s*$/.test(w.gapAfter(i - 1)));
      const verb = skipAdverbs(w, n);
      const verbNext = verb !== null && looksLikeVerb(w.norm(verb));
      if (roles.includes('subject') && (atStart || (clauseStart && verbNext))) role = 'subject';
      else if (roles.includes('pron') && after === null) role = 'pron';
      else if (roles.includes('object')) role = objectOrDet(prev, after);
      else role = roles.includes('det') ? 'det' : roles[0];
    }

    let word = FORMS[pronouns][role];
    if (suffix) {
      let end = suffix;
      if (pronouns === 'they' && suffix === 's') end = after && AFTER_HAS.has(after) ? 've' : 're';
      if (pronouns !== 'they' && (suffix === 're' || suffix === 've')) end = 's';
      word += `'${end}`;
    }
    if (atStart || m[1][0] !== m[1][0].toLowerCase()) word = word[0].toUpperCase() + word.slice(1);
    w.put(i, word);

    if (role !== 'subject') continue;
    // {pronoun} may be written either way, so its verbs always go to the student's form.
    const written = parts[0] === 'they' ? 'they' : parts[0].startsWith('pronoun') ? null : 'she';
    if (written === null || (written === 'they') !== (pronouns === 'they')) agree(w, i, pronouns === 'they', !!suffix);
  }
  return w.apply();
}

const countName = (text: string, name: string) => (name ? swapName(text, name, '\u0000', true).split('\u0000').length - 1 : 0);

/** "ava mae" to "Ava Mae". Leaves the rest of each word alone, so "McKenzie" stays. */
const capitalize = (name: string) => name.replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());

/**
 * Puts one student's name in place of another's, in any case. With a full name ("Ava Smith"), the
 * first name alone ("Ava") is changed to the new first name too.
 */
export function swapStudentName(text: string, from: string, to: string): string {
  const full = from.trim();
  if (!full) return text;
  const first = full.split(/\s+/)[0];
  let out = swapName(text, full, '\u0001', true);
  if (first !== full) out = swapName(out, first, '\u0002', true);
  return out.split('\u0001').join(to.trim()).split('\u0002').join(to.trim().split(/\s+/)[0]);
}

/** A comment written for one student, changed for another: name and pronouns. */
export function commentFor(text: string, from: Student, to: Student): string {
  const out = swapStudentName(text, from.name, to.name);
  return swapPronouns(out, pronounsUsed(text, from.pronouns), to.pronouns, to.name);
}

/** What Fix name changes: the new text, and the name and pronouns it changed from. */
export interface NameFix {
  text: string;
  /** The other student whose name was found, if any. */
  fromName: string | null;
  /** The pronouns changed from, when they changed. */
  fromPronouns: Pronouns | null;
}

/** Times a student's name, or their first name alone, is in a text. */
const nameCount = (text: string, name: string) => {
  const first = name.split(/\s+/)[0];
  return countName(text, name) + (first !== name ? countName(swapName(text, name, '', true), first) : 0);
};

/**
 * For a comment pasted from another student: puts in this student's name, capitalized, and pronouns.
 * Finds the other student by their name (or first name) in the class list, in any case, or else by
 * pronouns that aren't this student's. Also capitalizes this student's own name. Returns null when
 * there is nothing to change.
 */
export function fixNameAndPronouns(text: string, student: Student, classmates: Student[]): NameFix | null {
  const name = capitalize(student.name.trim());
  let from: Student | null = null;
  let most = 0;
  for (const s of classmates) {
    const other = s.name.trim();
    if (s.id === student.id || !other || other.toLowerCase() === name.toLowerCase()) continue;
    const n = nameCount(text, other);
    if (n > most) [from, most] = [s, n];
  }
  let out = name ? swapName(text, name, name, true) : text;
  const used = pronounsUsed(out, from ? from.pronouns : student.pronouns, !from);
  out = swapStudentName(out, from?.name ?? '', name);
  out = swapPronouns(out, used, student.pronouns, name);
  if (out === text) return null;
  return { text: out, fromName: from ? from.name.trim() : null, fromPronouns: used === student.pronouns ? null : used };
}
