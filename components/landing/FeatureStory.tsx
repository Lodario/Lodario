'use client';

import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowUpRight, CalendarDays, Check, HeartPulse } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { LandingAccountLink } from './LandingAccountLink';
import { LoadPreview, ReadinessPreview, SchedulePreview } from './ProductPreviews';

const stories = [
  { key: 'readiness', label: 'Your readiness', icon: HeartPulse, title: 'A little check-in. A clearer day.', copy: 'How you feel matters. Connect your daily wellness with your training history to see your readiness in context.', benefits: ['Log energy, sleep, and how you feel', 'See your daily readiness', 'Build a picture over time'], caption: 'Your body has a story. Start listening.', chip: 'Wellness, connected', tag: 'DAILY READINESS' },
  { key: 'training', label: 'Your training', icon: Activity, title: 'Give your effort some direction.', copy: 'Every session adds to the picture. Keep a record of your work and follow training-load trends across your football week.', benefits: ['Log your training sessions', 'Follow your workload trends', 'Keep your progress in view'], caption: 'A week of work. A wider perspective.', chip: 'Every session counts', tag: 'TRAINING OVERVIEW' },
  { key: 'calendar', label: 'Your week', icon: CalendarDays, title: 'Less catching up. More showing up.', copy: 'Training, matches, and team events in one calendar. Keep your own plans and your team’s schedule moving together.', benefits: ['Keep your football schedule together', 'Respond to team events', 'Stay connected to attendance updates'], caption: 'A little organisation. More room to play.', chip: 'Your week, organised', tag: 'YOUR FOOTBALL WEEK' },
] as const;

export function FeatureStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const selectFromHash = () => {
      const index = stories.findIndex(story => window.location.hash === `#feature-${story.key}`);
      if (index >= 0) setActive(index);
    };
    selectFromHash();
    window.addEventListener('hashchange', selectFromHash);
    return () => window.removeEventListener('hashchange', selectFromHash);
  }, []);

  return <div className="landing-story" data-story={stories[active].key}>
    <div className="landing-story-tabs" role="tablist" aria-label="Explore your Lodario day">
      {stories.map(({ key, label, icon: Icon }, index) => <button key={key} id={`feature-${key}`} ref={element => { refs.current[index] = element; }} role="tab" type="button" aria-selected={active === index} aria-controls={`story-${key}`} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => {
        let next: number;
        if (event.key === 'ArrowRight') next = (index + 1) % stories.length;
        else if (event.key === 'ArrowLeft') next = (index + stories.length - 1) % stories.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = stories.length - 1;
        else return;
        event.preventDefault();
        setActive(next);
        refs.current[next]?.focus();
      }}><Icon size={17} aria-hidden="true" />{label}</button>)}
    </div>
    {stories.map((story, index) => <div key={story.key} id={`story-${story.key}`} role="tabpanel" aria-labelledby={`feature-${story.key}`} hidden={active !== index} tabIndex={0} className="landing-story-panel">
      <div className="landing-story-visual">
        <div className="landing-story-orbit" aria-hidden="true" />
        <div className="landing-phone">
          <div className="landing-phone-island" aria-hidden="true" />
          <div className="landing-phone-brand"><AppLogo size={24} /><span>Lodario</span><span className="landing-demo-badge">Example</span></div>
          <div className="landing-phone-heading"><small>{story.tag}</small><strong>{index === 0 ? 'Let’s see how you feel.' : index === 1 ? 'Put your work in perspective.' : 'Your game. In the diary.'}</strong></div>
          {index === 0 ? <ReadinessPreview compact gradientId="story-readiness-gradient" /> : index === 1 ? <><LoadPreview /><div className="landing-phone-session"><Activity size={18} /><div><strong>Team training</strong><span>Logged session · 90 min</span></div><Check size={16} /></div></> : <><SchedulePreview /><div className="landing-phone-session"><CalendarDays size={18} /><div><strong>Match day</strong><span>Saturday · Your next chapter</span></div><ArrowUpRight size={16} /></div></>}
          <div className="landing-phone-nav" aria-hidden="true"><HeartPulse size={19} /><Activity size={19} /><CalendarDays size={19} /><span /></div>
        </div>
        <div className="landing-story-chip"><Check size={15} />{story.chip}</div>
        <p className="landing-story-caption">{story.caption}</p>
      </div>
      <div className="landing-story-copy"><span className="landing-eyebrow">A BIGGER PICTURE OF YOUR GAME</span><h3>{story.title}</h3><p>{story.copy}</p><ul>{story.benefits.map(benefit => <li key={benefit}><Check size={18} />{benefit}</li>)}</ul><LandingAccountLink /></div>
    </div>)}
  </div>;
}
