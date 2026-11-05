'use client';

import { useId } from 'react';
import type { TrainingBodyArea } from '@/lib/types';

const options: { value: TrainingBodyArea; label: string; emoji?: string }[] = [
  { value: 'upper-body', label: 'Upper-body', emoji: '💪' },
  { value: 'core', label: 'Core' },
  { value: 'lower-body', label: 'Lower-body', emoji: '🦵' },
];

function AbsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" style={{ display: 'block' }}>
      <path d="M7 2 4.5 5.5 6.5 10 7.5 21Q12 23 16.5 21L17.5 10 19.5 5.5 17 2" fill="#f6c46b" stroke="#c58a35" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M7 5Q9 3.5 11.5 5.5M12.5 5.5Q15 3.5 17 5" stroke="#c58a35" strokeLinecap="round" />
      {[7, 11, 15].map(y => <g key={y} fill="#d99b43"><rect x="8" y={y} width="3.4" height="3" rx="1" /><rect x="12.6" y={y} width="3.4" height="3" rx="1" /></g>)}
      <path d="M12 7v11" stroke="#b77e2e" strokeWidth=".8" strokeLinecap="round" />
      <circle cx="12" cy="19.5" r=".65" fill="#b77e2e" />
    </svg>
  );
}

export function BodyAreaSelector({ value, onChange }: {
  value: TrainingBodyArea[];
  onChange: (value: TrainingBodyArea[]) => void;
}) {
  const headingId = useId();
  return (
    <div className="log-body-areas">
      <h3 id={headingId}>Which areas did you train? <span>Select any</span></h3>
      <div className="log-body-area-options" role="group" aria-labelledby={headingId}>
        {options.map(option => <button key={option.value} type="button" aria-pressed={value.includes(option.value)} onClick={() => {
          onChange(value.includes(option.value) ? value.filter(area => area !== option.value) : [...value, option.value]);
        }}><span aria-hidden="true">{option.value === 'core' ? <AbsIcon /> : option.emoji}</span><span>{option.label}</span></button>)}
      </div>
    </div>
  );
}
