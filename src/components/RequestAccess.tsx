import { useState } from 'react';

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sends an access request through the Netlify form in index.html. The site owner gets it by email. */
export default function RequestAccess() {
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const valid = LOOKS_LIKE_EMAIL.test(email.trim());

  if (state === 'sent') return <p className="small">Thanks. You'll get an email when your account is ready.</p>;
  if (!open) {
    return (
      <p className="muted small">
        No account yet?{' '}
        <button type="button" className="link" onClick={() => setOpen(true)}>
          Request access
        </button>
      </p>
    );
  }

  const submit = async () => {
    setState('sending');
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ 'form-name': 'access-request', email: email.trim() }).toString(),
      });
      setState(res.ok ? 'sent' : 'error');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="request-access">
      <p className="muted small">Enter your email to ask for an account. You'll get an email when it's ready.</p>
      <form
        className="inline-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && state !== 'sending') void submit();
        }}
      >
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          aria-label="Email for access request"
          autoFocus
          autoComplete="email"
        />
        <button type="submit" className="btn" disabled={!valid || state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Request access'}
        </button>
      </form>
      {state === 'error' && <p className="error small">Couldn't send the request. Please try again.</p>}
    </div>
  );
}
