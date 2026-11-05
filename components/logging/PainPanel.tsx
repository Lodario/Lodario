'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Minus, Plus, ShieldAlert } from 'lucide-react';
import { Rating } from './Rating';
import { InjuryStatusToggle } from '@/components/InjuryStatusToggle';
import { isAutomaticInjuryPainLevel } from '@/lib/injury-status';
import type { PreviousPain } from '@/lib/previousPain';

interface PainPanelProps {
  level: number;
  onLevelChange: (value: number) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  injury: boolean;
  onInjuryChange: (value: boolean) => void;
  previousPain?: PreviousPain;
}

export function PainPanel({ level, onLevelChange, notes, onNotesChange, injury, onInjuryChange, previousPain }: PainPanelProps) {
  const [open, setOpen] = useState(level > 0);
  const switchChanged = useRef(false);
  const remembered = useRef<PreviousPain | undefined>(previousPain);
  const id = useId();
  useEffect(() => {
    if (switchChanged.current) { switchChanged.current = false; return; }
    if (level > 0) setOpen(true);
  }, [level]);
  const automaticInjury = level > 0 && isAutomaticInjuryPainLevel(level);
  const summary = level > 0 ? { level, notes, injury: injury || automaticInjury } : remembered.current || previousPain;
  return (
    <section className="log-card log-pain-panel">
      <div className={`log-pain-header ${previousPain ? 'log-pain-followup' : ''}`}>
      <button type="button" className="log-pain-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        {open ? <Minus size={23} /> : <Plus size={23} />}
        <span>{previousPain ? 'Are you still feeling pain?' : 'Any pain?'}</span>
        {(previousPain || (!open && level > 0)) && <span className="log-pain-summary">{summary?.level || 0}/10{(summary?.injury || isAutomaticInjuryPainLevel(summary?.level || 0)) && <ShieldAlert size={13} aria-label="Injury" />}</span>}
        <ChevronDown size={21} className={open ? 'is-open' : ''} />
      </button>
      {previousPain && <button type="button" role="switch" aria-checked={level > 0} aria-label="Still feeling pain" className="log-pain-switch" onClick={() => {
        switchChanged.current = true;
        if (level > 0) {
          remembered.current = { level, notes, injury };
          onLevelChange(0); onInjuryChange(false);
        } else {
          const pain = remembered.current || previousPain;
          onLevelChange(pain.level); onNotesChange(pain.notes); onInjuryChange(pain.injury);
        }
      }}><span className="log-pain-switch-track"><span /></span></button>}
      </div>
      <div id={id} hidden={!open} className="log-pain-content">
        <Rating label="Pain level" value={level} onChange={value => {
          onLevelChange(value);
          if (value === 0) onInjuryChange(false);
        }} color="#ff4d78" lowLabel="0 · No pain" highLabel="10 · Severe pain" />
        {level > 0 && <div className="log-pain-details">
          <InjuryStatusToggle checked={injury || automaticInjury} automaticallyEnabled={automaticInjury} onChange={onInjuryChange} />
          <label className="log-field-label" htmlFor={`${id}-notes`}>Pain location & description</label>
          <textarea id={`${id}-notes`} value={notes} onChange={event => onNotesChange(event.target.value)} rows={2} placeholder="Where does it hurt?" className="log-input" />
        </div>}
      </div>
    </section>
  );
}
