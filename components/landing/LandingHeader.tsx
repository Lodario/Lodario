'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, CalendarDays, ChevronDown, HeartPulse, Menu, X } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { LandingAccountLink } from './LandingAccountLink';

const products = [
  { icon: HeartPulse, title: 'Know your day', copy: 'Wellness and readiness, in perspective.', href: '#feature-readiness' },
  { icon: Activity, title: 'Understand your work', copy: 'Training logs and workload trends.', href: '#feature-training' },
  { icon: CalendarDays, title: 'Own your week', copy: 'Your football calendar, connected.', href: '#feature-calendar' },
];

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      const trigger = triggerRef.current?.getBoundingClientRect().width ? triggerRef.current : mobileTriggerRef.current;
      trigger?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return <header className="landing-header" ref={headerRef}>
    <div className="landing-container landing-nav">
      <Link href="/" className="landing-brand" aria-label="Lodario home"><AppLogo size={30} priority /><span>Lodario<span className="landing-brand-dot">.</span></span></Link>
      <nav className="landing-nav-links" aria-label="Main navigation">
        <button ref={triggerRef} type="button" aria-expanded={open} aria-controls="landing-product-menu" onClick={() => setOpen(!open)}>Discover Lodario<ChevronDown size={14} /></button>
        <a href="#your-workspace" onClick={() => setOpen(false)}>For your game</a>
        <a href="#start-free" onClick={() => setOpen(false)}>The free beta</a>
      </nav>
      <div className="landing-nav-actions">
        <LandingAccountLink variant="signin" />
        <LandingAccountLink className="landing-nav-cta" />
        <button ref={mobileTriggerRef} className="landing-mobile-menu" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="landing-product-menu" onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </div>
    <div id="landing-product-menu" className={`landing-mega-menu ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="landing-container landing-menu-grid">
        {products.map(({ icon: Icon, title, copy, href }) => <a key={href} href={href} onClick={() => setOpen(false)}><span className="landing-menu-icon"><Icon size={25} strokeWidth={1.5} /></span><strong>{title}<ArrowUpRight size={18} /></strong><p>{copy}</p></a>)}
        <nav className="landing-mobile-links" aria-label="Mobile navigation">
          <a href="#your-workspace" onClick={() => setOpen(false)}>Players, Coaches & Guardians</a>
          <a href="#start-free" onClick={() => setOpen(false)}>Explore the free beta</a>
          <LandingAccountLink variant="signin" />
          <Link href="/player-signup" onClick={() => setOpen(false)}>Sign Up</Link>
        </nav>
      </div>
    </div>
    <div className="landing-reading-progress" aria-hidden="true" />
  </header>;
}
