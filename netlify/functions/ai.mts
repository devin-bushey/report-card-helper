import OpenAI from 'openai';
import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';
import { createClient } from '@supabase/supabase-js';

export const config = { path: '/api/ai' };

// Override with OPENAI_MODEL in Netlify if needed.
const DEFAULT_MODEL = 'gpt-6.2-sol';
// Long enough for a 2000-word comment.
const MAX_INPUT_CHARS = 40000;
// Keep in sync with src/ai.ts.
const MAX_STYLE_CHARS = 1000;
const MAX_NOTE_CHARS = 500;
const MAX_MESSAGES = 10;
const MAX_EDITS = 8;
const PLACEHOLDER = '[Student]';
const MAX_SECTIONS = 30;
const MAX_BANK_LINES = 6;

const PRONOUNS = { he: 'he/him', she: 'she/her', they: 'they/them' } as const;
type Pronouns = keyof typeof PRONOUNS;

/** Every form of each set, with verbs to match. */
const PRONOUN_FORMS: Record<Pronouns, string> = {
  he: '"he", "him", "his" and "himself", with verbs like "he is", "he has", "he shares"',
  she: '"she", "her", "hers" and "herself", with verbs like "she is", "she has", "she shares"',
  they: '"they", "them", "their", "theirs" and "themselves", with plural verbs like "they are", "they have", "they share"',
};

/** How to refer to the student after their name. */
const pronounGuide = (pronouns: Pronouns) =>
  `The student uses ${PRONOUNS[pronouns]} pronouns: ${PRONOUN_FORMS[pronouns]}. Never use other pronouns for the student. "They" and "their" for classmates or the class are fine.`;

/** One-click tones for Polish. Keep the ids in sync with TONES in src/ai.ts. */
const TONES = {
  warmer: 'Make it warmer and more personal, as if the teacher is talking to the family.',
  direct: 'Make it more direct: say each point plainly, with fewer softening words.',
  encouraging: 'Make it more encouraging, especially how next steps are framed.',
  simpler: 'Make it simpler: shorter sentences and everyday words.',
  formal: 'Make it more formal and professional.',
} as const;
type Tone = keyof typeof TONES;

const CONTEXT = `You help an elementary teacher in Greater Victoria, British Columbia, Canada with report card comments. The class is a Grade 2/3 French Immersion class, but all comments are written in English. Parents read these comments.`;

const SHARED_RULES = `- The student is written as ${PLACEHOLDER}. Keep ${PLACEHOLDER} exactly as written and never invent a name.
- Keep BC reporting terms exactly as written: the proficiency levels (Emerging, Developing, Proficient, Extending) and competency names (for example Communication, Thinking, Personal and Social).
- Keep French words and phrases exactly as written (for example "Je suis fière de toi.").
- Use Canadian spelling.
- Text between ** and ** is bold. Keep the ** markers around the same words, and do not add new ones.`;

const EDIT_SYSTEM = `${CONTEXT} You edit the teacher's comments.

Rules:
- Keep the teacher's meaning. Do not add facts, praise or concerns that are not in the comment or the teacher's request.
${SHARED_RULES}`;

const CHAT_SYSTEM = `${CONTEXT} While writing, the teacher asks you for ideas, wording and advice.

Rules:
- Answer briefly and practically, in plain language. A short list is fine.
- You do not know the student. Only state facts about the student that the teacher gave you. Wording the teacher can adapt is fine.
${SHARED_RULES}
- Put your answer in "reply", as plain text with no markdown. Do not repeat the sentences there.
- Put up to 4 new sentences ready to add to the comment in "sentences", or none when they would not help. Each one stands alone and uses ${PLACEHOLDER} for the student.
- When the teacher asks you to change the comment, or a change would clearly help, also put the changes in "edits" so the teacher can use them with one click. Otherwise leave "edits" empty.
- For each edit, "from" is copied exactly, character for character, from the current comment: a sentence, a line, or a few lines in a row. "to" is the new text, keeping line breaks where they belong (use a blank line between paragraphs). Use "" for "to" to remove the text. "why" says what it does in 2 to 4 words.
- Edits do not overlap and are listed in the order they appear in the comment. Keep the teacher's meaning in edits: do not add facts about the student.
- Only when the teacher asks for comment bank lines (lines to reuse for any student), put up to 6 in "bank_lines" and leave "sentences" empty. Otherwise leave "bank_lines" empty.
- For the student in "reply", "sentences" and "edits", use only the pronouns given in the context, with verbs that match them.
- A bank line suits any student at that level and says nothing only this student did. Write {name} for the student, never ${PLACEHOLDER}. Bank lines are used for students with any pronouns, so for pronouns write {they}, {them}, {their}, {theirs} or {themselves}, with the verbs that go with "they" (for example "{they} are", "{they} share"). The app fills in each student's own pronouns and verbs. Never write he, she, him, her, his, hers, or a plain they, them or their for the student. Set "section" to the title of the bank section it fits best, copied exactly, or "" if none fits.`;

/** The teacher's saved tone notes come after the fixed rules, so they cannot remove them. */
function withStyle(system: string, style: string): string {
  if (!style) return system;
  return `${system}

The teacher's style notes. Follow them unless they break a rule above.
<style_notes>
${style}
</style_notes>`;
}

const pronounRule = (pronouns: Pronouns) =>
  `Use ${PLACEHOLDER} the first time the student is mentioned. After that, you may use pronouns. ${pronounGuide(pronouns)}`;

const request = (note: string) => (note ? `\n\n<teacher_request>\n${note}\n</teacher_request>` : '');

const NOTE_RULE = ' Also follow the teacher\'s request below. It comes before the style notes if they disagree, but never before the rules.';

function shortenPrompt(text: string, pronouns: Pronouns, note: string): string {
  const target = Math.floor(text.trim().length * 0.7);
  return `Shorten this comment to about ${target} characters, including spaces. Keep the most important strengths and next steps. If it has bullet lists, keep the layout and drop or merge the least important bullets. ${pronounRule(pronouns)}${note ? NOTE_RULE : ''}

Return only the finished comment as plain text: no quotes, bold, markdown headings or notes. Keep the comment's own layout: lines ending in ":" and bullet lines starting with "•" or "-" stay on their own lines, with the same bullet character.${request(note)}

<comment>
${text}
</comment>`;
}

function polishPrompt(text: string, pronouns: Pronouns, tone: Tone | '', note: string): string {
  const goal = tone
    ? `${TONES[tone]} Change the sentences that need it most, up to ${MAX_EDITS}.`
    : note
      ? `Change the sentences that need it most to meet the teacher's request, up to ${MAX_EDITS}.`
      : "Suggest up to 5 changes that clearly help: remove repetition, vary how sentences begin, fix grammar, fix pronouns or verbs that don't match the student's pronouns, or make the wording clearer. If the comment is already good, suggest fewer or none.";
  return `Suggest changes to this comment, one sentence at a time. ${goal}${note ? NOTE_RULE : ''}

For each change:
- "from" is copied exactly, character for character, from the comment: one whole sentence, or one whole bullet or heading line, without the line break.
- "to" is the new version. A bullet line keeps its bullet character. Never change heading lines that end in ":".
- "why" says what the change does in 2 to 4 words, for example "smoother wording" or "removes repetition".
- Each sentence is in at most one change. List the changes in the order they appear in the comment.
- ${pronounRule(pronouns)} Only switch to a pronoun where ${PLACEHOLDER} is already named earlier in the comment.
- Keep the comment about the same length or shorter.${request(note)}

<comment>
${text}
</comment>`;
}

const EDITS_FORMAT = {
  type: 'json_schema',
  name: 'comment_edits',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['edits'],
    properties: {
      edits: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['from', 'to', 'why'],
          properties: { from: { type: 'string' }, to: { type: 'string' }, why: { type: 'string' } },
        },
      },
    },
  },
} as const;

const CHAT_FORMAT = {
  type: 'json_schema',
  name: 'chat_reply',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['reply', 'sentences', 'edits', 'bank_lines'],
    properties: {
      reply: { type: 'string' },
      sentences: { type: 'array', items: { type: 'string' } },
      edits: EDITS_FORMAT.schema.properties.edits,
      bank_lines: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['text', 'section'],
          properties: { text: { type: 'string' }, section: { type: 'string' } },
        },
      },
    },
  },
} as const;

function chatContext(subject: string, level: string, pronouns: Pronouns, comment: string, sections: string[]): string {
  const lines = [
    `Subject: ${subject}`,
    sections.length ? `Comment bank sections for this subject: ${sections.join('; ')}` : 'No comment bank sections yet.',
    level ? `Proficiency level chosen: ${level}` : 'No proficiency level chosen yet.',
    `${pronounGuide(pronouns)} Write ${PLACEHOLDER} the first time the student is mentioned in each sentence you suggest.`,
    comment.trim() ? `The teacher's comment so far:\n<comment>\n${comment}\n</comment>` : 'The comment is empty so far.',
  ];
  return `What the teacher is working on:\n${lines.join('\n')}`;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

/** True when the request carries a valid Supabase session. Only invited teachers have accounts. */
async function isSignedIn(req: Request, url: string, anonKey: string): Promise<boolean> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.auth.getUser(token);
  return !error && Boolean(data.user);
}

type Body = Record<string, unknown>;
type Built = { params: ResponseCreateParamsNonStreaming; structured: boolean; declined: string };

/** Checks the request and builds the OpenAI call, or returns null when the request is bad. */
function build(body: Body, model: string): Built | null {
  const { action, pronouns, style = '', note = '' } = body;
  if (typeof pronouns !== 'string' || !(pronouns in PRONOUNS)) return null;
  if (!isText(style, MAX_STYLE_CHARS) || !isText(note, MAX_NOTE_CHARS)) return null;
  const p = pronouns as Pronouns;
  const base = { model, max_output_tokens: 16000 };

  if (action === 'polish' || action === 'shorten') {
    const { text, tone = '' } = body;
    if (!isText(text, MAX_INPUT_CHARS) || !text.trim()) return null;
    if (tone !== '' && (typeof tone !== 'string' || !(tone in TONES))) return null;
    const instructions = withStyle(EDIT_SYSTEM, style.trim());
    const declined = 'The AI declined to rewrite this comment. Try editing it by hand.';
    if (action === 'shorten') {
      return { params: { ...base, instructions, input: shortenPrompt(text, p, note.trim()) }, structured: false, declined };
    }
    return {
      params: { ...base, instructions, input: polishPrompt(text, p, tone as Tone | '', note.trim()), text: { format: EDITS_FORMAT } },
      structured: true,
      declined,
    };
  }

  if (action === 'chat') {
    const { messages, subject, level = '', comment = '', sections = [] } = body;
    if (!isText(subject, 100) || !isText(level, 40) || !isText(comment, MAX_INPUT_CHARS)) return null;
    if (!Array.isArray(sections) || sections.length > MAX_SECTIONS || !sections.every((t) => isText(t, 100))) return null;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return null;
    const valid = messages.every(
      (m) => m && (m.role === 'user' || m.role === 'assistant') && isText(m.content, MAX_INPUT_CHARS) && m.content.trim(),
    );
    if (!valid || messages[messages.length - 1].role !== 'user') return null;
    const history = (messages as { role: 'user' | 'assistant'; content: string }[]).map((m) => ({ role: m.role, content: m.content }));
    return {
      params: {
        ...base,
        instructions: withStyle(CHAT_SYSTEM, style.trim()),
        input: [{ role: 'developer', content: chatContext(subject, level, p, comment, sections) }, ...history],
        text: { format: CHAT_FORMAT },
      },
      structured: true,
      declined: 'The AI declined to answer. Try asking another way.',
    };
  }

  return null;
}

/** Keeps only well-formed comment bank lines from the model's JSON. */
function cleanBankLines(value: unknown): { text: string; section: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((b) => b && typeof b.text === 'string' && b.text.trim() && typeof b.section === 'string')
    .map((b) => ({ text: (b.text as string).trim(), section: (b.section as string).trim() }))
    .slice(0, MAX_BANK_LINES);
}

/** Keeps only well-formed edits from the model's JSON. */
function cleanEdits(value: unknown): { from: string; to: string; why: string }[] {
  const edits = (value as { edits?: unknown })?.edits;
  if (!Array.isArray(edits)) return [];
  return edits
    .filter((e) => e && typeof e.from === 'string' && typeof e.to === 'string' && typeof e.why === 'string')
    .slice(0, MAX_EDITS);
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey || !process.env.OPENAI_API_KEY) {
    return json({ error: 'AI is not set up yet. Add OPENAI_API_KEY and the Supabase settings in Netlify.' }, 503);
  }
  if (!(await isSignedIn(req, supabaseUrl, supabaseKey))) {
    return json({ error: 'Please sign in again to use the AI.' }, 401);
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  const built = body && typeof body === 'object' ? build(body, model) : null;
  if (!built) return json({ error: 'Bad request.' }, 400);

  try {
    const client = new OpenAI(); // reads OPENAI_API_KEY
    const response = await client.responses.create(built.params);

    const result = response.output_text.trim();
    if (!result) {
      const refused = response.output.some(
        (item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'),
      );
      if (refused || response.incomplete_details?.reason === 'content_filter') {
        return json({ error: built.declined }, 422);
      }
      return json({ error: 'The AI did not finish. Please try again.' }, 502);
    }
    if (response.status === 'incomplete') {
      return json({ error: 'The AI did not finish. Please try again.' }, 502);
    }
    if (!built.structured) return json({ text: result });

    let parsed: unknown;
    try {
      parsed = JSON.parse(result);
    } catch {
      return json({ error: 'The AI sent back something unexpected. Please try again.' }, 502);
    }
    if (body.action === 'polish') return json({ edits: cleanEdits(parsed) });
    const { reply, sentences, bank_lines } = parsed as { reply?: unknown; sentences?: unknown; bank_lines?: unknown };
    return json({
      bankLines: cleanBankLines(bank_lines),
      edits: cleanEdits(parsed),
      reply: typeof reply === 'string' ? reply.trim() : '',
      sentences: Array.isArray(sentences) ? sentences.filter((s) => typeof s === 'string' && s.trim()).slice(0, 4) : [],
    });
  } catch (err) {
    if (err instanceof OpenAI.AuthenticationError) {
      console.error('OpenAI auth failed', err.message);
      return json({ error: 'The AI key is not valid. Check OPENAI_API_KEY in Netlify.' }, 503);
    }
    if (err instanceof OpenAI.NotFoundError) {
      console.error('OpenAI model not found', model, err.message);
      return json({ error: `The AI model "${model}" is not available. Check OPENAI_MODEL in Netlify.` }, 503);
    }
    if (err instanceof OpenAI.RateLimitError) {
      return json({ error: 'The AI is busy or out of credit. Wait a minute and try again.' }, 429);
    }
    if (err instanceof OpenAI.APIError) {
      console.error('OpenAI API error', err.status, err.message);
      return json({ error: 'The AI service had a problem. Please try again.' }, 502);
    }
    console.error('AI function failed', err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
};
