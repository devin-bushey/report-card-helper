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

async function addStudent(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('New student name'), name);
  await user.click(within(screen.getByRole('region', { name: 'Students' })).getByRole('button', { name: 'Add' }));
}

const commentBox = (subject: string, student: string) =>
  screen.getByLabelText(`${subject} comment for ${student}`) as HTMLTextAreaElement;

it('builds a comment by clicking lines, copies it and saves it', async () => {
  const user = userEvent.setup();
  render(<App />);
  await addStudent(user, 'Zoé');

  // First subject tab (Français) is open. Click two lines.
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

it('keeps data after a reload', async () => {
  const user = userEvent.setup();
  render(<App />);
  await addStudent(user, 'Ben');
  await user.type(commentBox('Français', 'Ben'), 'Typed by hand.');
  cleanup();

  render(<App />);
  expect(commentBox('Français', 'Ben').value).toBe('Typed by hand.');
});

it('shows curriculum links for data saved before links existed', async () => {
  // Same situation as a browser that saved data on an earlier version.
  const { createSeedData } = await import('./seed');
  const old = createSeedData();
  old.subjects = old.subjects.map(({ links: _links, ...s }) => s);
  localStorage.setItem('report-card-helper:data', JSON.stringify(old));

  const user = userEvent.setup();
  render(<App />);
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
  render(<App />);
  await addStudent(user, 'Zoé');
  await user.click(screen.getByRole('button', { name: /Zoé reads simple French texts/ }));
  await user.click(screen.getByRole('button', { name: /Polish/ }));

  const [url, init] = fetchMock.mock.calls[0];
  const body = JSON.parse(init.body as string);
  expect(url).toBe('/api/ai');
  expect((init.headers as Record<string, string>)['x-app-passcode']).toBe('secret');
  expect(JSON.stringify(body)).not.toContain('Zoé');
  expect(body.text).toBe('[Student] reads simple French texts with growing fluency.');

  // The name comes back in the suggestion, and accepting it can be undone.
  expect(await screen.findByText('Zoé is a confident reader who enjoys French books.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Use this' }));
  expect(commentBox('Français', 'Zoé').value).toBe('Zoé is a confident reader who enjoys French books.');
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(commentBox('Français', 'Zoé').value).toBe('Zoé reads simple French texts with growing fluency.');
});

it('asks for the passcode before calling the AI', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await addStudent(user, 'Ava');
  await user.type(commentBox('Français', 'Ava'), 'Ava works hard.');
  await user.click(screen.getByRole('button', { name: /Polish/ }));
  expect(screen.getByText('Add the AI passcode in Settings first.')).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
});
