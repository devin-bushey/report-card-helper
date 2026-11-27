// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Renders the app and opens the Français tab, which most tests use. */
async function renderApp(user: ReturnType<typeof userEvent.setup>) {
  render(<App />);
  await user.click(screen.getByRole('button', { name: /^Français/ }));
}

async function addStudent(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('New student name'), name);
  await user.click(within(screen.getByRole('region', { name: 'Students' })).getByRole('button', { name: 'Add' }));
}

const commentBox = (subject: string, student: string) =>
  screen.getByLabelText(`${subject} comment for ${student}`) as HTMLTextAreaElement;

it('builds a comment by clicking lines, copies it and saves it', async () => {
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Zoé');

  // On the Français tab, click two lines.
  await user.click(screen.getByRole('button', { name: /Zoé listens carefully/ }));
  await user.click(screen.getByRole('button', { name: /Zoé reads simple French texts/ }));
  expect(commentBox('Français', 'Zoé').value).toBe(
    'Zoé listens carefully and understands most classroom instructions in French. Zoé reads simple French texts with growing fluency.',
  );
  expect(screen.getByRole('button', { name: /Français/ }).textContent).toContain('1/1');

  // Clicking a used line removes it.
  await user.click(screen.getByRole('button', { name: /Zoé listens carefully/ }));
  expect(commentBox('Français', 'Zoé').value).toBe('Zoé reads simple French texts with growing fluency.');

  // Copy puts plain text on the clipboard.
  await user.click(screen.getByRole('button', { name: 'Copy' }));
  expect(await navigator.clipboard.readText()).toBe('Zoé reads simple French texts with growing fluency.');
  expect(screen.getByRole('button', { name: 'Copied!' })).toBeTruthy();

  // Saved to the browser.
  expect(localStorage.getItem('report-card-helper:data')).toContain('Zoé reads simple French texts');

  // The curriculum link for this subject opens in a new tab.
  const grade3 = screen.getByRole('link', { name: 'Grade 3' });
  expect(grade3.getAttribute('href')).toBe('https://curriculum.gov.bc.ca/curriculum/fral/3/core');
  expect(grade3.getAttribute('target')).toBe('_blank');

  // Other subjects have their own empty comment.
  await user.click(screen.getByRole('button', { name: /^Math/ }));
  expect(commentBox('Math', 'Zoé').value).toBe('');
});

it('opens on the Main Comment tab', async () => {
  render(<App />);
  const bank = within(screen.getByRole('region', { name: 'Comment bank' }));
  expect(bank.getAllByRole('heading', { level: 3 })[0].textContent).toBe('Opening');
  expect(bank.queryByText(/BC curriculum/)).toBeNull();
});

it('keeps data after a reload', async () => {
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Ben');
  await user.type(commentBox('Français', 'Ben'), 'Typed by hand.');
  cleanup();

  await renderApp(user);
  expect(commentBox('Français', 'Ben').value).toBe('Typed by hand.');
});

it('lets the teacher rename, add, reorder and delete sections', async () => {
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Ava');
  const bank = () => within(screen.getByRole('region', { name: 'Comment bank' }));
  const headings = () => bank().getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

  await user.click(bank().getByRole('button', { name: /Edit sections/ }));

  // Rename "Proficiency".
  const [firstTitle] = bank().getAllByLabelText('Section title') as HTMLInputElement[];
  expect(firstTitle.value).toBe('Proficiency');
  await user.clear(firstTitle);
  await user.type(firstTitle, 'Levels');

  // Add a section, then add a line to it. The new section's line box gets focus.
  await user.type(bank().getByLabelText('New section title'), 'Work habits');
  await user.click(bank().getByRole('button', { name: 'Add section' }));
  const newLine = bank().getByLabelText('New line for Work habits');
  expect(document.activeElement).toBe(newLine);
  await user.type(newLine, '{{name} tidies up.');
  await user.click(within(newLine.closest('form')!).getByRole('button', { name: 'Add' }));

  // Move the new section to the top.
  for (let i = 0; i < 3; i++) await user.click(bank().getByRole('button', { name: 'Move Work habits up' }));

  // Delete "Creating and communicating" (needs two clicks).
  const titles = bank().getAllByLabelText('Section title') as HTMLInputElement[];
  const target = titles.find((t) => t.value === 'Creating and communicating')!;
  const deleteButton = within(target.parentElement!).getByRole('button', { name: 'Delete' });
  await user.click(deleteButton);
  await user.click(within(target.parentElement!).getByRole('button', { name: 'Delete section?' }));

  await user.click(bank().getByRole('button', { name: 'Done' }));
  expect(headings()).toEqual(['Levels', 'Work habits', 'Exploring and reflecting', 'Next steps']);
  expect(bank().getByRole('button', { name: /Ava tidies up\./ })).toBeTruthy();

  // Survives a reload.
  cleanup();
  await renderApp(user);
  expect(headings()).toEqual(['Levels', 'Work habits', 'Exploring and reflecting', 'Next steps']);
});

it('keeps sections separate for each subject', async () => {
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Ava');
  const bank = () => within(screen.getByRole('region', { name: 'Comment bank' }));
  const headings = () => bank().getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  const mathBefore = (await (async () => {
    await user.click(screen.getByRole('button', { name: /^Math/ }));
    return headings();
  })());

  // On Français: rename Proficiency, add a section, delete Next steps.
  await user.click(screen.getByRole('button', { name: /^Français/ }));
  await user.click(bank().getByRole('button', { name: /Edit sections/ }));
  const titles = bank().getAllByLabelText('Section title') as HTMLInputElement[];
  await user.clear(titles[0]);
  await user.type(titles[0], 'Niveaux');
  await user.type(bank().getByLabelText('New section title'), 'Oral language');
  await user.click(bank().getByRole('button', { name: 'Add section' }));
  const nextSteps = titles.find((t) => t.value === 'Next steps')!;
  await user.click(within(nextSteps.parentElement!).getByRole('button', { name: 'Delete' }));
  await user.click(within(nextSteps.parentElement!).getByRole('button', { name: 'Delete section?' }));
  await user.click(bank().getByRole('button', { name: 'Done' }));
  expect(headings()).toEqual(['Niveaux', 'Exploring and reflecting', 'Creating and communicating', 'Oral language']);

  // Math is unchanged.
  await user.click(screen.getByRole('button', { name: /^Math/ }));
  expect(headings()).toEqual(mathBefore);
  expect(headings()).toContain('Proficiency');
  expect(headings()).toContain('Next steps');
  expect(headings()).not.toContain('Oral language');
});

it('shows curriculum links for data saved before links existed', async () => {
  // Same situation as a browser that saved data on an earlier version.
  const { createSeedData } = await import('./seed');
  const old = createSeedData();
  old.subjects = old.subjects.map(({ links: _links, ...s }) => s);
  localStorage.setItem('report-card-helper:data', JSON.stringify(old));

  const user = userEvent.setup();
  await renderApp(user);
  expect(screen.getByRole('link', { name: 'Grade 3' }).getAttribute('href')).toBe(
    'https://curriculum.gov.bc.ca/curriculum/fral/3/core',
  );
  await user.click(screen.getByRole('button', { name: /^General/ }));
  expect(screen.getByRole('link', { name: 'Thinking' }).getAttribute('href')).toBe(
    'https://curriculum.gov.bc.ca/competencies/thinking',
  );
});

it('never sends the student name to the AI', async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () => ({ text: '[Student] is a confident reader who enjoys French books.' }),
  }));
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem('report-card-helper:passcode', 'secret');

  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Zoé');
  await user.click(screen.getByRole('button', { name: /Zoé reads simple French texts/ }));
  await user.type(screen.getByLabelText('Extra request for the AI'), 'Mention that Zoé loves reading at home.');
  await user.click(screen.getByRole('button', { name: /Polish/ }));

  const [url, init] = fetchMock.mock.calls[0];
  const body = JSON.parse(init.body as string);
  expect(url).toBe('/api/ai');
  expect((init.headers as Record<string, string>)['x-app-passcode']).toBe('secret');
  expect(JSON.stringify(body)).not.toContain('Zoé');
  expect(body.text).toBe('[Student] reads simple French texts with growing fluency.');
  expect(body.note).toBe('Mention that [Student] loves reading at home.');
  expect(body.style).toContain('Grade 6');

  // The name comes back in the suggestion, and accepting it can be undone.
  expect(await screen.findByText('Zoé is a confident reader who enjoys French books.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Use this' }));
  expect(commentBox('Français', 'Zoé').value).toBe('Zoé is a confident reader who enjoys French books.');
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(commentBox('Français', 'Zoé').value).toBe('Zoé reads simple French texts with growing fluency.');
  // The one-off request clears once a suggestion is used.
  expect((screen.getByLabelText('Extra request for the AI') as HTMLInputElement).value).toBe('');
});

it('sends the style notes from Settings to the AI', async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () => ({ text: '[Student] works hard.' }),
  }));
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem('report-card-helper:passcode', 'secret');
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Ava');

  await user.click(screen.getByRole('button', { name: 'Settings' }));
  const notes = screen.getByLabelText('Style notes');
  await user.clear(notes);
  await user.type(notes, 'Keep it to three sentences.');
  await user.click(screen.getByRole('button', { name: 'Write' }));
  await user.type(commentBox('Français', 'Ava'), 'Ava works hard.');
  await user.click(screen.getByRole('button', { name: /Shorten/ }));

  const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
  expect(body.action).toBe('shorten');
  expect(body.style).toBe('Keep it to three sentences.');
  expect(body.note).toBe('');
});

it('asks for the passcode before calling the AI', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const user = userEvent.setup();
  await renderApp(user);
  await addStudent(user, 'Ava');
  await user.type(commentBox('Français', 'Ava'), 'Ava works hard.');
  await user.click(screen.getByRole('button', { name: /Polish/ }));
  expect(screen.getByText('Add the AI passcode in Settings first.')).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
});
