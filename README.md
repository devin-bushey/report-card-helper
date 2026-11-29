# Report Card Helper

A simple web app for writing report card comments. Built for a Grade 2/3 French Immersion teacher in Greater Victoria (SD61).

- Build lists of common comments for each subject. Starter lists follow the BC curriculum: each subject's Curricular Competencies, the Core Competencies (General tab), and the Provincial Proficiency Scale.
- Click lines to add them to a student's comment. Click again to remove.
- `{name}` in a line becomes the student's name. `{their}`, `{them}` and `{themselves}` follow the student's pronouns. Each section has a type: **Sentences** join the paragraph, **Paragraph** starts a new one, and **List** adds a bullet under the section's intro lines (like "{name} is able to:" and "Writing:"), added once. Clicked lines go in section order, whatever order they're clicked in, and removing a list's last bullet removes its intro lines. In the comment box, Enter continues a list and **• List** turns lines into a list. Copy pastes real bullets and bold labels into Google Docs, and `•` lines into plain text boxes.
- Pick each student's Proficiency Scale level (or IE) per subject. It is kept apart from the comment, like on the report.
- Starter lines follow the teacher's own style. Subjects use SD61's feedback order: This term, Is able to, Working on, Moving forward. Settings → Comment bank → Reset comment bank to default loads the latest starter lines into saved data.
- Paste a class list (one name per line) to add every student at once.
- Each comment shows its status: not started (grey ring), started (half amber) or done (green check). Copying marks it done, editing it again sets it back to started, and **Mark done** sets it by hand. Tabs and the header show progress.
- **Copy & next** copies the comment, marks it done and moves to the next student who isn't done. Shortcuts: Ctrl/⌘+Enter (copy and next), Alt/⌥+↑/↓ (change student), Alt/⌥+←/→ (change subject).
- Optional AI buttons: **Polish** (smooth the lines into a paragraph) and **Shorten** (fit the character limit).
  An optional box adds a one-off request, like "make it more encouraging". Tone notes for every request are editable in Settings.
- Copy plain text into MyEducation BC.

## Privacy

Data saves in the browser (localStorage) first. Signed-in teachers also get a cloud copy in Supabase, so it works across devices.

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
npm run build
```

For the AI function locally, copy `.env.example` to `.env` and fill it in.

## Deploy

Pushing to `main` deploys to Netlify. In Netlify site settings, set these environment variables:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI API key. Set a monthly budget in the OpenAI dashboard. |
| `OPENAI_MODEL` | Optional. Defaults to `gpt-6.2-sol`. |
| `VITE_SUPABASE_URL` | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key. Public; row level security keeps each teacher's data private. |

Without the Supabase vars the app saves in the browser only, and the AI buttons are off.

## Accounts

Sign-ups are off in Supabase. Teachers press "Request access" in Settings, which sends a Netlify form. Turn on form
detection in Netlify and add an email notification for the `access-request` form. To approve someone, go to
Supabase, Authentication, Users, and click "Invite user" with their email.
