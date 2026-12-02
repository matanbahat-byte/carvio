'use client';
import {useState} from 'react';
import {nextStepConsentText, setPendingNextStepOptin} from '../lib/next-step-optin.ts';
// Unchecked by default. Explicit opt-in only. Not wired into the signup block yet: that block changed on main (PRs #174/#175).
export function NextStepOptIn({language}: {language: 'he' | 'en'}) {
  const [checked, setChecked] = useState(false);
  return (
    <label className="next-step-optin" style={{display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.6}}>
      <input type="checkbox" checked={checked} onChange={e => { setChecked(e.target.checked); setPendingNextStepOptin(localStorage, e.target.checked); }} style={{marginTop: 4}} />
      <span>{nextStepConsentText(language)}</span>
    </label>
  );
}
