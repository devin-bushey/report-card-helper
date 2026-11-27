# Report Card Helper

Keep it simple. One teacher uses this. No backend besides the single AI function.

## Commands
- `npm run dev:netlify` runs the app and AI function at http://localhost:8888
- `npm test` runs Vitest
- `npm run build` type-checks and builds

## Layout
- `src/store.ts`: pure functions that take and return `AppData`, plus localStorage load/save. Put new data changes here and test them in `store.test.ts`.
- `src/text.ts`: `{name}` filling, adding/removing lines, name anonymizing for the AI.
- `src/seed.ts`: default subjects and starter comment lines.
- `netlify/functions/ai.mts`: Claude call for Polish and Shorten. Checks `APP_PASSCODE`.

## Rules
- Student names must never be sent to the AI. Always go through `askAi` in `src/ai.ts`, which anonymizes.
- If `AppData` changes shape, bump `version` and migrate old data in `parseData`. Teachers have real data saved.
- Comments are English, Canadian spelling.
