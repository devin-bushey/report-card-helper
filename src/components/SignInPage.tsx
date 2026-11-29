import { ChoosePassword, SignInForm } from './Account';

interface Props {
  /** 'loading' while checking sign-in or loading work, 'password' after an invite or reset link. */
  step: 'signed-out' | 'password' | 'loading';
  email?: string;
  onSignOut: () => Promise<string | null>;
}

/** The only page shown until the teacher is signed in and their work has loaded. */
export default function SignInPage({ step, email, onSignOut }: Props) {
  return (
    <main className="gate">
      <div className="gate-card">
        <h1 className="gate-title">
          <img src="/bus.svg" alt="" className={`gate-bus ${step === 'loading' ? 'gate-bus-loading' : ''}`} />
          Frizzle
        </h1>
        {step === 'loading' && <p className="muted">Warming up the bus…</p>}
        {step === 'signed-out' && (
          <>
            <p className="muted">Build report card comments in a few clicks. Sign in to get started.</p>
            <SignInForm />
          </>
        )}
        {step === 'password' && (
          <>
            <p className="muted">
              Welcome{email ? `, ${email}` : ''}. Choose a password so you can sign in next time.
            </p>
            <ChoosePassword />
            <p className="muted small">
              Not you?{' '}
              <button type="button" className="link" onClick={() => void onSignOut()}>
                Sign out
              </button>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
