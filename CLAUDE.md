# Frizzle

Keep it simple. Invited teachers sign in; each has their own data. Access requests come through the Netlify form in `index.html`. The only backend is Supabase (auth + one `app_data` row per teacher, guarded by row level security, called straight from the browser) and the AI function.

## Commands
- `npm run dev` runs the app and AI function at http://localhost:5173. `vite.config.ts` serves `/api/ai` from the function file and reads `.env`.
- `npm run build` type-checks and builds

## Layout
- `src/store.ts`: pure functions that take and return `AppData`, plus localStorage load/save. Put new data changes here.
- `src/text.ts`: adding/removing lines, name anonymizing for the AI.
- `src/pronouns.ts`: `fillLine` fills `{name}` and pronoun tokens (`{they}`, `{their}`, `{his/her}`, `{pronoun}`...) and plain he/she bank lines. `swapPronouns` rewrites a comment from one set to another, verbs included, leaving "their" for groups ("students") alone. `commentFor` (Copy to next), `fixNameAndPronouns` (Fix name) and `setPronouns` in the store (Settings) use it.
- Comments are saved as plain text: one line per row, `• ` starts a bullet, `**text**` is bold. `src/components/CommentBox.tsx` is the Tiptap editor that shows them formatted. `src/richText.ts` converts between the text and the editor. Everything else (AI, bank, copy) works on the text.
- `src/seed.ts`: default subjects and starter comment lines.
- `src/supabase.ts`: Supabase client and sign-in. `src/cloud.ts`: load/save the cloud row with a `rev` check. Saves send only changed top-level keys through the `save_data` Postgres function. `src/useCloudSync.ts`: keeps localStorage and the cloud in step, and handles conflicts.
- `netlify/functions/ai.mts`: OpenAI calls. Checks the Supabase session. Actions: `polish` (sentence edits as JSON, optional one-click tone), `shorten` (whole comment) and `chat` (Ask AI ideas, never edits the comment). Fixed rules live in `EDIT_SYSTEM` and `CHAT_SYSTEM`. Tone lives in the teacher's editable style notes (default: `DEFAULT_AI_STYLE` in `src/seed.ts`), added after the rules.
- `src/components/AiSuggestions.tsx`: Polish suggestion cards (accept or reject each). `src/components/AskAi.tsx`: the Ask AI chat under the editor.

## Rules
- Don't write or run tests. Check changes with `npm run build` and by trying them in the app.
- Student names must never be sent to the AI. Always call the AI through `src/ai.ts`: its `askAi` hides the name in every string it sends.
- If `AppData` changes shape, bump `version` and migrate old data in `parseData`. Teachers have real data saved, in localStorage and in Supabase.
- Comments are English, Canadian spelling.
