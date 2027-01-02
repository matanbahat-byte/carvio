'use client';
import { useState } from 'react';
import { useCamvioTrack } from './camvio-analytics';

export function CamvioConfirm({ token }: { token: string }) {
  const track = useCamvioTrack();
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const confirm = async () => {
    if (state === 'working' || state === 'done') return;
    setState('working');
    try {
      const response = await fetch('/api/camvio-verify', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setState('done');
        setMessage(data.email ? `You are signed in as ${data.email}.` : 'You are signed in.');
        track('camvio_signup_completed', { surface: 'confirm' });
      } else {
        setState('error');
        setMessage(typeof data.error === 'string' ? data.error : 'That link did not work.');
      }
    } catch {
      setState('error');
      setMessage('The request did not go through. Try again.');
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
      <button type="button" onClick={confirm} disabled={state === 'working' || state === 'done'} className="w-full rounded-xl bg-slate-900 px-4 py-3 font-bold text-white disabled:opacity-60">
        {state === 'done' ? 'Signed in' : state === 'working' ? 'Signing in…' : 'Sign in to CAMVIO'}
      </button>
      {message ? <p role="status" className="mt-4 text-sm text-slate-700">{message}</p> : null}
    </div>
  );
}
