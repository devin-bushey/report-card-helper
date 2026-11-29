import { createClient, type Session } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Null until the Supabase env vars are set. The app then works on this device only. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

export const MIN_PASSWORD = 8;

/** Set when the teacher arrives from a "forgot password" email, until they choose a new one. */
let resetting = false;

function needClient() {
  if (!supabase) throw new Error('Cloud save is not set up yet.');
  return supabase;
}

/** Signs in with email and password. Only invited teachers have accounts. */
export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await needClient().auth.signInWithPassword({ email: email.trim(), password });
  if (!error) return;
  if (error.code === 'invalid_credentials') throw new Error('Wrong email or password.');
  if (error.status === 429) throw new Error('Too many tries. Wait a few minutes and try again.');
  throw new Error("Couldn't sign in. Please try again.");
}

/** Emails a link that signs the teacher in so they can choose a new password. */
export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await needClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
  if (!error) return;
  if (error.status === 429) throw new Error('Too many emails. Wait a few minutes and try again.');
  throw new Error("Couldn't send the email. Please try again.");
}

/**
 * Sets the signed-in teacher's password. Also marks that they have one, so teachers who came in
 * through an invite or reset link are asked to choose one.
 */
export async function setPassword(password: string): Promise<void> {
  const { error } = await needClient().auth.updateUser({ password, data: { password_set: true } });
  if (!error || error.code === 'same_password') {
    resetting = false;
    if (error) await needClient().auth.updateUser({ data: { password_set: true } });
    return;
  }
  if (error.code === 'weak_password') throw new Error(`Choose a stronger password, at least ${MIN_PASSWORD} characters.`);
  throw new Error("Couldn't save the password. Please try again.");
}

/** True when the teacher still needs to choose a password (after an invite or reset link). */
export const needsPassword = (session: Session | null) =>
  Boolean(session && (resetting || session.user.user_metadata?.password_set !== true));

/** Signs out on this device only. Other devices stay signed in. */
export async function signOut(): Promise<void> {
  await supabase?.auth.signOut({ scope: 'local' });
}

/** Calls back with the current session now and whenever it changes. Returns a stop function. */
export function onSession(cb: (session: Session | null) => void): () => void {
  if (!supabase) {
    cb(null);
    return () => {};
  }
  void supabase.auth.getSession().then(({ data }) => cb(data.session));
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') resetting = true;
    cb(session);
  });
  return () => data.subscription.unsubscribe();
}

/** The signed-in user's access token, for the AI function. */
export async function accessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
