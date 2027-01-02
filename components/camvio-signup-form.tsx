'use client';
import { useState } from 'react';
import { useCamvioTrack } from './camvio-analytics';

// One screen, two separate decisions: sign in, and (separately, unchecked) alerts on
// new matches. The disclosure of the shared account sits above the button, because it
// is the thing a person needs to know before they type an address.
export function CamvioSignupForm() {
  const track = useCamvioTrack();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    track('camvio_signup_started', { surface: 'signup' });
    try {
      const response = await fetch('/api/camvio-signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, consent }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setState('sent');
        setMessage(typeof data.message === 'string' ? data.message : 'If that address can be used, a sign-in link is on its way.');
        track('camvio_signup_completed', { surface: 'signup' });
      } else {
        setState('error');
        setMessage(typeof data.message === 'string' ? data.message : 'That address could not be used.');
      }
    } catch {
      setState('error');
      setMessage('The request did not go through. Try again.');
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
      <label className="block text-sm font-semibold text-slate-700">
        Email address
        <input
          type="email" required value={email} onChange={(event) => setEmail(event.target.value)}
          autoComplete="email" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-slate-900"
        />
      </label>
      <label className="mt-4 flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 h-4 w-4" />
        <span>Email me when new roles match my search. At most one email a day, and every alert has a one-click way out.</span>
      </label>
      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
        CAMVIO is built by CARVIO and uses one account for both products. Signing in here
        does not sign you up for CARVIO email, and a CARVIO account never receives CAMVIO
        alerts unless you ask for them here.
      </p>
      <button type="submit" disabled={state === 'sending'} className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-3 font-bold text-white disabled:opacity-60">
        {state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
      </button>
      {message ? <p role="status" className="mt-4 text-sm text-slate-700">{message}</p> : null}
    </form>
  );
}
