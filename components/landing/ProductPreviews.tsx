import { ArrowUpRight, BatteryMedium, CalendarDays, Check, ChevronDown, Moon, ShieldCheck, Zap } from 'lucide-react';

export function ReadinessPreview({ compact = false, gradientId = 'feature-readiness-gradient' }: { compact?: boolean; gradientId?: string }) {
  return <div className={`landing-readiness ${compact ? 'landing-readiness-compact' : ''}`}>
    <div className="landing-preview-label"><span><span className="landing-live-dot" />Daily readiness</span><span>EXAMPLE</span></div>
    <div className="landing-gauge">
      <svg viewBox="0 0 240 150" fill="none" aria-hidden="true">
        <defs><linearGradient id={gradientId} x1="24" y1="125" x2="218" y2="125" gradientUnits="userSpaceOnUse"><stop stopColor="#ffd43b" /><stop offset=".55" stopColor="#ff922b" /><stop offset="1" stopColor="#ff4d1f" /></linearGradient></defs>
        <path d="M 25 125 A 95 95 0 0 1 215 125" stroke="#292825" strokeWidth="9" strokeLinecap="round" />
        <path d="M 25 125 A 95 95 0 0 1 215 125" stroke={`url(#${gradientId})`} strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray="84 100" />
        <path d="M 42 125 A 78 78 0 0 1 198 125" stroke="#33312b" strokeWidth="1" strokeDasharray="1 9" />
      </svg>
      <div className="landing-gauge-value"><strong>84<span>/100</span></strong><span>A clearer picture of your day</span></div>
    </div>
    <div className="landing-preview-metrics"><span><BatteryMedium size={14} />Energy<strong>8/10</strong></span><span><Moon size={14} />Sleep<strong>8h</strong></span><span><Zap size={14} />Fatigue<strong>Low</strong></span></div>
    {!compact && <p className="landing-preview-note">Wellness and training history, brought together.</p>}
  </div>;
}

export function LoadPreview() {
  const bars = [38, 63, 48, 82, 55, 24, 70];
  return <div className="landing-load-preview" aria-label="Example weekly training load chart">
    <div className="landing-preview-label"><span>This week</span><span>TRAINING LOAD</span></div>
    <div className="landing-chart-bars">{bars.map((height, index) => <div key={index}><span style={{ height: `${height}%` }} /><small>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</small></div>)}</div>
    <div className="landing-chart-summary"><span><span className="landing-live-dot" />A week of work, in perspective.</span><ArrowUpRight size={16} /></div>
  </div>;
}

export function SchedulePreview() {
  return <div className="landing-schedule-preview">
    <div className="landing-preview-label"><span>Your next session</span><CalendarDays size={15} /></div>
    <div className="landing-week">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => <span key={i} className={i === 2 ? 'is-today' : ''}><small>{day}</small><strong>{12 + i}</strong><i /></span>)}</div>
    <div className="landing-schedule-event"><span className="landing-event-icon"><CalendarDays size={18} /></span><div><strong>Team training</strong><span>Wednesday · 18:30–20:00</span></div><Check size={16} /></div>
  </div>;
}

export const landingFaqs = [
  { question: 'What is Lodario?', answer: 'Lodario is a football training and team platform. Players can log wellness and training, see their daily readiness, track their workload, and organise their schedule. Coaches get a connected view of their team, with planning, player insights, and attendance tools.' },
  { question: 'Can I use it without a team or a coach?', answer: 'Yes. You can use your Player account independently for your own training, wellness check-ins, readiness, and calendar. You can join a team later using a coach’s invite code.' },
  { question: 'Do I need a wearable or other equipment?', answer: 'No. Lodario works with the wellness check-ins and training sessions you log yourself. You can use it in your browser on your phone or computer.' },
  { question: 'Is Lodario free to use?', answer: 'The current public beta is free, with no subscription or payment required. Lodario is still being developed, and features may evolve during the beta.' },
  { question: 'How do younger players and Guardians get access?', answer: 'Player access follows the age and Guardian requirements for their country. Younger players may need a verified Guardian relationship and approval. Guardian accounts are linked through an invitation and can access only the information permitted for that player. Coaches must be 18 or older.' },
];

export function LandingFaq() {
  return <div className="landing-faq-list">{landingFaqs.map(({ question, answer }, i) => <details key={question} className="landing-faq-item" id={i === 4 ? 'guardian-access' : undefined}><summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary><p>{answer}</p></details>)}<div className="landing-health-note"><ShieldCheck size={16} /><p>Readiness and training guidance are informational. For pain, injury, or medical concerns, speak with a qualified professional.</p></div></div>;
}
