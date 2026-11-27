import Anthropic from '@anthropic-ai/sdk';
import { timingSafeEqual } from 'node:crypto';

export const config = { path: '/api/ai' };

const MODEL = 'claude-opus-5-5';
const MAX_INPUT_CHARS = 4000;
const PLACEHOLDER = '[Student]';

const PRONOUNS = { he: 'he/him', she: 'she/her', they: 'they/them' } as const;
type Pronouns = keyof typeof PRONOUNS;
type Action = 'polish' | 'shorten';

const SYSTEM = `You edit report card comments written by an elementary teacher in Greater Victoria, British Columbia, Canada. The class is a Grade 2/3 French Immersion class, but all comments are written in English. Parents read these comments.

Rules:
- Keep the teacher's meaning. Do not add facts, praise or concerns that are not in the original.
- The student is written as ${PLACEHOLDER}. Keep ${PLACEHOLDER} exactly as written and never invent a name.
- Keep BC reporting terms exactly as written: the proficiency levels (Emerging, Developing, Proficient, Extending) and competency names (for example Communication, Thinking, Personal and Social).
- Use Canadian spelling.
- Use a warm, clear, professional tone in plain language parents understand.
- Return only the finished comment as plain text: no heading, quotes, markdown or notes.`;

function instructions(action: Action, charLimit: number, pronouns: Pronouns): string {
  const pronounRule = `Start with ${PLACEHOLDER}. Later sentences may use ${PRONOUNS[pronouns]} pronouns for the student.`;
  if (action === 'shorten') {
    const target = Math.floor(charLimit * 0.9);
    return `Shorten this comment to under ${target} characters, including spaces. Keep the most important strengths and next steps. ${pronounRule}`;
  }
  return `Rewrite this comment as one smooth paragraph. Remove repetition, vary how sentences begin, and keep it about the same length. ${pronounRule}`;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

function passcodeMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const expected = process.env.APP_PASSCODE;
  if (!expected || !process.env.ANTHROPIC_API_KEY) {
    return json({ error: 'AI is not set up yet. Add ANTHROPIC_API_KEY and APP_PASSCODE in Netlify.' }, 503);
  }
  if (!passcodeMatches(req.headers.get('x-app-passcode') ?? '', expected)) {
    return json({ error: 'Wrong passcode. Check it in Settings.' }, 401);
  }

  let body: { action?: unknown; text?: unknown; charLimit?: unknown; pronouns?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const { action, text, charLimit, pronouns } = body;
  if (
    (action !== 'polish' && action !== 'shorten') ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > MAX_INPUT_CHARS ||
    typeof charLimit !== 'number' ||
    charLimit < 50 ||
    typeof pronouns !== 'string' ||
    !(pronouns in PRONOUNS)
  ) {
    return json({ error: 'Bad request.' }, 400);
  }

  try {
    const client = new Anthropic();
    const message = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `${instructions(action, charLimit, pronouns as Pronouns)}\n\n<comment>\n${text}\n</comment>`,
          },
        ],
      })
      .finalMessage();

    if (message.stop_reason === 'refusal') {
      return json({ error: 'The AI declined to rewrite this comment. Try editing it by hand.' }, 422);
    }
    const result = message.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
      .trim();
    if (!result || message.stop_reason === 'max_tokens') {
      return json({ error: 'The AI did not finish. Please try again.' }, 502);
    }
    return json({ text: result });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic auth failed', err.message);
      return json({ error: 'The AI key is not valid. Check ANTHROPIC_API_KEY in Netlify.' }, 503);
    }
    if (err instanceof Anthropic.RateLimitError) {
      return json({ error: 'The AI is busy. Wait a minute and try again.' }, 429);
    }
    if (err instanceof Anthropic.APIError) {
      console.error('Anthropic API error', err.status, err.message);
      return json({ error: 'The AI service had a problem. Please try again.' }, 502);
    }
    console.error('AI function failed', err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
};
