# Report Card Helper

Keep it simple. One teacher uses this. No backend besides the single AI function.

## Commands
- `npm run dev` runs the app and AI function at http://localhost:5173. `vite.config.ts` serves `/api/ai` from the function file and reads `.env`.
- `npm run build` type-checks and builds

## Layout
- `src/store.ts`: pure functions that take and return `AppData`, plus localStorage load/save. Put new data changes here.
- `src/text.ts`: `{name}` filling, adding/removing lines, name anonymizing for the AI.
- `src/seed.ts`: default subjects and starter comment lines.
- `netlify/functions/ai.mts`: OpenAI call for Polish and Shorten. Checks `APP_PASSCODE`. Fixed rules live in its `SYSTEM` prompt. Tone lives in the teacher's editable style notes (default: `DEFAULT_AI_STYLE` in `src/seed.ts`), added after the rules.

## Rules
- Don't write or run tests. Check changes with `npm run build` and by trying them in the app.
- Student names must never be sent to the AI. Always go through `askAi` in `src/ai.ts`, which anonymizes.
- If `AppData` changes shape, bump `version` and migrate old data in `parseData`. Teachers have real data saved.
- Comments are English, Canadian spelling.
