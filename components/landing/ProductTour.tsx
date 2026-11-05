'use client';

import { useRef, useState } from 'react';
import { Activity, ArrowRight, CalendarDays, Check, ClipboardList, Home, ShieldCheck, TrendingUp, UserRound, Users } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { LandingAccountLink } from './LandingAccountLink';
import { LoadPreview, ReadinessPreview, SchedulePreview } from './ProductPreviews';

type Role = 'player' | 'coach' | 'guardian';
const roleContent = {
  player: { title: 'For the player with more to give.', description: 'Understand your body, keep your training in view, and build a routine you can come back to.', benefits: ['Daily wellness and readiness', 'Training logs and workload trends', 'Your football week, organised'], icon: UserRound, label: 'Players' },
  coach: { title: 'See the team. Know the individual.', description: 'Bring player check-ins, training, and schedules into one place so you can plan with more context.', benefits: ['Team and individual player insights', 'Shared calendars and session planning', 'RSVP and attendance tracking'], icon: ClipboardList, label: 'Coaches' },
  guardian: { title: 'Closer to their journey.', description: 'Stay connected to your linked player’s schedule and updates, with clear permissions and verified access.', benefits: ['A verified connection to your player', 'Schedule and attendance updates', 'Permission-based, read-only insights'], icon: ShieldCheck, label: 'Guardians' },
} as const;
const roles: Role[] = ['player', 'coach', 'guardian'];

function CoachPreview() {
  return <div className="landing-coach-preview"><div className="landing-tour-topline"><div><small>TEAM OVERVIEW</small><h3>Your team, in focus.</h3></div><span className="landing-demo-badge">Example data</span></div>
    <div className="landing-team-stats"><div><Users size={17} /><strong>18</strong><span>Players</span></div><div><Activity size={17} /><strong>76<span>/100</span></strong><span>Average readiness</span></div><div><CalendarDays size={17} /><strong>3</strong><span>Sessions this week</span></div></div>
    <div className="landing-player-table"><div className="landing-table-heading"><span>PLAYER</span><span>READINESS</span><span>CHECK-IN</span></div>{[{ name: 'Player 01', score: 84, status: 'Complete' }, { name: 'Player 02', score: 72, status: 'Complete' }, { name: 'Player 03', score: 61, status: 'Pending' }].map((player, i) => <div className="landing-table-row" key={player.name}><span><i>{String(i + 1).padStart(2, '0')}</i>{player.name}</span><span><strong>{player.score}</strong><i style={{ width: `${player.score}%` }} /></span><span className={player.status === 'Pending' ? 'is-pending' : ''}>{player.status === 'Complete' && <Check size={12} />}{player.status}</span></div>)}</div>
    <div className="landing-tour-status"><span className="landing-live-dot" />A connected view of your players’ day.</div>
  </div>;
}

function GuardianPreview() {
  return <div className="landing-guardian-preview"><div className="landing-tour-topline"><div><small>YOUR LINKED PLAYER</small><h3>Connected. With care.</h3></div><span className="landing-demo-badge">Example data</span></div><div className="landing-guardian-connection"><span><UserRound size={24} /></span><div><strong>Linked player</strong><small>Verified Guardian relationship</small></div><ShieldCheck size={21} /></div><SchedulePreview /><div className="landing-permissions-preview"><ShieldCheck size={18} /><div><strong>Clear permissions. Thoughtful access.</strong><p>Follow the journey with the visibility your relationship allows.</p></div></div></div>;
}

export function ProductTour() {
  const [activeRole, setActiveRole] = useState<Role>('player');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const content = roleContent[activeRole];

  return <>
    <div className="landing-role-tabs" role="tablist" aria-label="Explore Lodario by role">{roles.map((role, index) => {
      const Icon = roleContent[role].icon;
      return <button type="button" role="tab" id={`role-${role}`} aria-selected={activeRole === role} aria-controls={`panel-${role}`} tabIndex={activeRole === role ? 0 : -1} key={role} ref={element => { tabRefs.current[index] = element; }} onClick={() => setActiveRole(role)} onKeyDown={event => {
        let nextIndex: number;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % roles.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index + roles.length - 1) % roles.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = roles.length - 1;
        else return;
        event.preventDefault();
        setActiveRole(roles[nextIndex]);
        tabRefs.current[nextIndex]?.focus();
      }}><Icon size={16} aria-hidden="true" />{roleContent[role].label}</button>;
    })}</div>
    <div className="landing-role-panel" key={activeRole} role="tabpanel" id={`panel-${activeRole}`} aria-labelledby={`role-${activeRole}`} tabIndex={0}>
      <div className="landing-app-preview"><div className="landing-app-chrome"><span><AppLogo size={23} />Lodario</span><span>{activeRole === 'coach' ? 'Coach' : content.label.slice(0, -1)} workspace <i /></span></div><div className="landing-app-preview-body"><aside aria-hidden="true">{[Home, Activity, CalendarDays, TrendingUp, UserRound].map((Icon, i) => <span key={i} className={i === 0 ? 'is-active' : ''}><Icon size={18} /></span>)}</aside><div className="landing-app-screen">{activeRole === 'player' ? <><div className="landing-tour-topline"><div><small>YOUR PERSONAL TRAINING GUIDE</small><h3>Every day is a new opportunity.</h3></div><span className="landing-demo-badge">Example data</span></div><div className="landing-player-screen"><ReadinessPreview gradientId="tour-readiness-gradient" /><div><LoadPreview /><SchedulePreview /></div></div></> : activeRole === 'coach' ? <CoachPreview /> : <GuardianPreview />}</div></div><div className="landing-app-preview-caption"><span className="landing-live-dot" />Wellness. Training. Your week. Connected.</div></div>
      <div className="landing-role-copy"><span className="landing-eyebrow">YOUR GAME. YOUR PERSPECTIVE.</span><h3>{content.title}</h3><p>{content.description}</p><ul>{content.benefits.map(benefit => <li key={benefit}><Check size={17} />{benefit}</li>)}</ul>{activeRole === 'guardian' ? <a href="#guardian-access" onClick={() => { const details = document.getElementById("guardian-access"); if (details instanceof HTMLDetailsElement) details.open = true; }} className="landing-text-link">Explore Guardian access<ArrowRight size={16} /></a> : <LandingAccountLink />}</div>
    </div>
  </>;
}
