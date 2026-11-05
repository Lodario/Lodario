'use client';

import { useEffect, useRef } from 'react';

export function LandingExperience({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sections = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    let observer: IntersectionObserver | undefined;
    let frame = 0;

    const configureReveals = () => {
      observer?.disconnect();
      sections.forEach(section => section.classList.remove('is-pending'));
      if (preference.matches || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.remove('is-pending');
          entry.target.classList.add('is-revealed');
          observer?.unobserve(entry.target);
        });
      }, { threshold: 0.06 });
      sections.forEach(section => {
        if (section.classList.contains('is-revealed')) return;
        if (section.getBoundingClientRect().top < window.innerHeight - 40) {
          section.classList.add('is-revealed');
        } else {
          section.classList.add('is-pending');
          observer?.observe(section);
        }
      });
    };

    const updateScroll = () => {
      frame = 0;
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      root.style.setProperty('--landing-progress', String(distance > 0 ? Math.min(1, window.scrollY / distance) : 0));
      root.style.setProperty('--hero-offset', preference.matches ? '0px' : `${Math.min(window.scrollY * 0.12, 60)}px`);
      root.dataset.scrolled = String(window.scrollY > 32);
    };
    const scheduleScroll = () => { if (!frame) frame = window.requestAnimationFrame(updateScroll); };
    document.documentElement.dataset.landingPage = 'true';
    configureReveals();
    updateScroll();
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll);
    preference.addEventListener('change', configureReveals);

    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleScroll);
      window.removeEventListener('resize', scheduleScroll);
      preference.removeEventListener('change', configureReveals);
      delete document.documentElement.dataset.landingPage;
    };
  }, []);

  return <div className="landing-page" ref={rootRef}>{children}</div>;
}
