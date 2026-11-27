# Report Card Helper

A simple web app for writing report card comments. Built for a Grade 2/3 French Immersion teacher in Greater Victoria (SD61).

- Build lists of common comments for each subject. Starter lists follow the BC curriculum: each subject's Curricular Competencies, the Core Competencies (General tab), and the Provincial Proficiency Scale.
- Click lines to add them to a student's comment. Click again to remove.
- `{name}` in a line becomes the student's name.
- Optional AI buttons: **Polish** (smooth the lines into a paragraph) and **Shorten** (fit the character limit).
  An optional box adds a one-off request, like "make it more encouraging". Tone notes for every request are editable in Settings.
- Copy plain text into MyEducation BC.

## Privacy

All data stays in the teacher's browser (localStorage). There is no login and no database.

The AI buttons send only the comment text. The student's name is replaced with `[Student]` before it leaves the browser and put back after.

Data lives in one browser on one computer. Clearing browser data deletes it. Chrome is recommended. Safari may clear site data after 7 days without a visit.

## Tech

- React + TypeScript + Vite (static site)
- One Netlify Function (`netlify/functions/ai.mts`) that calls the OpenAI Responses API (`gpt-6.2-sol` by default)
- Hosted on Netlify

## Develop

```sh
npm install
npm run dev          # app + AI function at http://localhost:5173 (reads .env)
npm test
npm run build
```

For the AI function locally, copy `.env.example` to `.env` and fill it in.

## Deploy

Pushing to `main` deploys to Netlify. In Netlify site settings, set these environment variables:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI API key. Set a monthly budget in the OpenAI dashboard. |
| `OPENAI_MODEL` | Optional. Defaults to `gpt-6.2-sol`. |
| `APP_PASSCODE` | Shared passcode the teacher enters once in Settings. Stops strangers using the AI. |

The app works without these. Only the AI buttons need them.
