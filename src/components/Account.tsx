import { useState } from 'react';
import { MIN_PASSWORD, sendPasswordReset, setPassword, signIn, supabase } from '../supabase';
import ConfirmButton from './ConfirmButton';
import RequestAccess from './RequestAccess';

interface Props {
  email: string | undefined;
  onSignOut: () => Promise<string | null>;
}

type Message = { text: string; error: boolean } | null;

/** The Account section in Settings: who is signed in, change password, sign out. */
export default function Account({ email, onSignOut }: Props) {
  const [changing, setChanging] = useState(false);
  if (!supabase) return <p className="muted small">Cloud save is not set up yet. Your work is saved in this browser.</p>;
  return (
    <>
      <p className="small">
        Signed in as <strong>{email}</strong>. Your work saves automatically to the cloud and opens on any device you
        sign in on.
      </p>
      {changing ? (
        <ChoosePassword label="New password" onDone={() => setChanging(false)} />
      ) : (
        <div className="inline-row">
          <button type="button" className="btn" onClick={() => setChanging(true)}>
            Change password
          </button>
          <SignOut onSignOut={onSignOut} />
        </div>
      )}
    </>
  );
}

function Note({ message }: { message: Message }) {
  return message && <p className={message.error ? 'error small' : 'small'}>{message.text}</p>;
}

/** Runs an action with a busy flag, showing its error or success text. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const run = async (action: () => Promise<void>, success?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ text: success, error: false });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Something went wrong.', error: true });
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, setMessage, run };
}

export function SignInForm() {
  const [email, setEmail] = useState('');
  const [password, setPasswordInput] = useState('');
  const { busy, message, setMessage, run } = useAction();

  const forgot = () => {
    if (!email.trim()) {
      setMessage({ text: 'Type your email above first, then click "Forgot password?" again.', error: true });
      return;
    }
    void run(
      () => sendPasswordReset(email),
      `If ${email.trim()} has an account, an email is on its way. Click the link in it to choose a new password.`,
    );
  };

  return (
    <>
      <form
        className="sign-in"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void run(() => signIn(email, password));
        }}
      >
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPasswordInput(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <div className="sign-in-actions">
          <button type="submit" className="btn btn-primary" disabled={!email.trim() || !password || busy}>
            {busy ? 'Hopping on…' : 'Sign in'}
          </button>
          <button type="button" className="link small" onClick={forgot} disabled={busy}>
            Forgot password?
          </button>
        </div>
      </form>
      <Note message={message} />
      <RequestAccess />
    </>
  );
}

export function ChoosePassword({ label = 'Choose a password', onDone }: { label?: string; onDone?: () => void }) {
  const [password, setPasswordInput] = useState('');
  const { busy, message, run } = useAction();
  const tooShort = password.length < MIN_PASSWORD;

  return (
    <>
      <form
        className="sign-in"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort && !busy) void run(async () => {
            await setPassword(password);
            onDone?.();
          });
        }}
      >
        <label className="field">
          <span>{label}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPasswordInput(e.target.value)}
            autoComplete="new-password"
            autoFocus
          />
        </label>
        <div className="sign-in-actions">
          <button type="submit" className="btn btn-primary" disabled={tooShort || busy}>
            {busy ? 'Saving…' : 'Save password'}
          </button>
          {onDone && (
            <button type="button" className="btn btn-quiet" onClick={onDone}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <p className="muted small">At least {MIN_PASSWORD} characters. You'll use it with your email to sign in next time.</p>
      <Note message={message} />
    </>
  );
}

function SignOut({ onSignOut }: { onSignOut: () => Promise<string | null> }) {
  const [message, setMessage] = useState<Message>(null);
  return (
    <>
      <span>
        <ConfirmButton
          label="Sign out"
          confirmLabel="Sign out and remove from this device"
          className="btn"
          onConfirm={() => void onSignOut().then((err) => err && setMessage({ text: err, error: true }))}
        />
      </span>
      <Note message={message} />
    </>
  );
}
