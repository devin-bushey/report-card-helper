import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';

export const config = { path: '/api/ai' };

// Override with OPENAI_MODEL in Netlify if needed.
const DEFAULT_MODEL = 'gpt-6.2-sol';
const MAX_INPUT_CHARS = 4000;
// Keep in sync with src/ai.ts.
const MAX_STYLE_CHARS = 1000;
const MAX_NOTE_CHARS = 500;
const PLACEHOLDER = '[Student]';

const PRONOUNS = { he: 'he/him', she: 'she/her', they: 'they/them' } as const;
type Pronouns = keyof typeof PRONOUNS;
type Action = 'polish' | 'shorten';

const SYSTEM = `You edit report card comments written by an elementary teacher in Greater Victoria, British Columbia, Canada. The class is a Grade 2/3 French Immersion class, but all comments are written in English. Parents read these comments.

Rules:
- Keep the teacher's meaning. Do not add facts, praise or concerns that are not in the comment or the teacher's request.
- The student is written as ${PLACEHOLDER}. Keep ${PLACEHOLDER} exactly as written and never invent a name.
- Keep BC reporting terms exactly as written: the proficiency levels (Emerging, Developing, Proficient, Extending) and competency names (for example Communication, Thinking, Personal and Social).
- Keep French words and phrases exactly as written (for example "Je suis fière de toi.").
- Use Canadian spelling.
- Return only the finished comment as plain text: no quotes, bold, markdown headings or notes. Keep the comment's own
  layout: lines ending in ":" and bullet lines starting with "•" or "-" stay on their own lines, with the same bullet character.`;

/** The teacher's saved tone notes come after the fixed rules, so they cannot remove them. */
function systemPrompt(style: string): string {
  if (!style) return SYSTEM;
  return `${SYSTEM}

The teacher's style notes. Follow them unless they break a rule above.
<style_notes>
${style}
</style_notes>`;
}

function instructions(action: Action, charLimit: number, pronouns: Pronouns, hasNote: boolean): string {
  const pronounRule = `Use ${PLACEHOLDER} the first time the student is mentioned. After that, you may use ${PRONOUNS[pronouns]} pronouns for the student.`;
  const noteRule = hasNote
    ? ' Also follow the teacher\'s request below. It comes before the style notes if they disagree, but never before the rules.'
    : '';
  if (action === 'shorten') {
    const target = Math.floor(charLimit * 0.9);
    return `Shorten this comment to under ${target} characters, including spaces. Keep the most important strengths and next steps. If it has bullet lists, keep the layout and drop or merge the least important bullets. ${pronounRule}${noteRule}`;
  }
  const length = hasNote ? 'keep it about the same length unless the request says otherwise' : 'keep it about the same length';
  return `Polish this comment. If it has headings and bullet lists, keep that layout and only improve the wording; otherwise rewrite it as one smooth paragraph. Where the comment covers them, put strengths first, then next steps, then how ${PLACEHOLDER} will be supported at school or home. Keep any opening or closing sentence at the start or end. Remove repetition, vary how sentences begin, and ${length}. ${pronounRule}${noteRule}`;
}

function userPrompt(action: Action, text: string, charLimit: number, pronouns: Pronouns, note: string): string {
  const request = note ? `\n\n<teacher_request>\n${note}\n</teacher_request>` : '';
  return `${instructions(action, charLimit, pronouns, Boolean(note))}${request}\n\n<comment>\n${text}\n</comment>`;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

/** True when the request carries a valid Supabase session. Only invited teachers have accounts. */
async function isSignedIn(req: Request, url: string, anonKey: string): Promise<boolean> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.auth.getUser(token);
  return !error && Boolean(data.user);
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey || !process.env.OPENAI_API_KEY) {
    return json({ error: 'AI is not set up yet. Add OPENAI_API_KEY and the Supabase settings in Netlify.' }, 503);
  }
  if (!(await isSignedIn(req, supabaseUrl, supabaseKey))) {
    return json({ error: 'Please sign in again to use Polish and Shorten.' }, 401);
  }

  let body: { action?: unknown; text?: unknown; charLimit?: unknown; pronouns?: unknown; style?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const { action, text, charLimit, pronouns, style = '', note = '' } = body;
  if (
    (action !== 'polish' && action !== 'shorten') ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > MAX_INPUT_CHARS ||
    typeof charLimit !== 'number' ||
    charLimit < 50 ||
    typeof pronouns !== 'string' ||
    !(pronouns in PRONOUNS) ||
    typeof style !== 'string' ||
    style.length > MAX_STYLE_CHARS ||
    typeof note !== 'string' ||
    note.length > MAX_NOTE_CHARS
  ) {
    return json({ error: 'Bad request.' }, 400);
  }

  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  try {
    const client = new OpenAI(); // reads OPENAI_API_KEY
    const response = await client.responses.create({
      model,
      instructions: systemPrompt(style.trim()),
      input: userPrompt(action, text, charLimit, pronouns as Pronouns, note.trim()),
      max_output_tokens: 4000,
    });

    const result = response.output_text.trim();
    if (!result) {
      const refused = response.output.some(
        (item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'),
      );
      if (refused || response.incomplete_details?.reason === 'content_filter') {
        return json({ error: 'The AI declined to rewrite this comment. Try editing it by hand.' }, 422);
      }
      return json({ error: 'The AI did not finish. Please try again.' }, 502);
    }
    if (response.status === 'incomplete') {
      return json({ error: 'The AI did not finish. Please try again.' }, 502);
    }
    return json({ text: result });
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
