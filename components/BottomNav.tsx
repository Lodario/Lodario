'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, PlusCircle, Calendar as CalendarIcon, BarChart2 } from 'lucide-react';

export function BottomNav() {
  const pathname = usePathname();
  const [compact, setCompact] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const expandedUntil = useRef(0);
  const gradientId = `player-nav-gradient-${useId().replace(/:/g, '')}`;

  // Capture also catches the calendar's nested scroll viewport.
  useEffect(() => {
    setCompact(false);
    expandedUntil.current = Date.now() + 900;
    const isNavEvent = (event: Event) => event.target instanceof Node && navRef.current?.contains(event.target);
    const onScroll = (event: Event) => {
      if (isNavEvent(event)) return;
      const target = event.target;
      const top = target instanceof HTMLElement ? target.scrollTop : window.scrollY;
      if (top <= 8) {
        setCompact(false);
      } else if (Date.now() >= expandedUntil.current) {
        setCompact(true);
      }
    };
    const onInteract = (event: Event) => {
      if (!isNavEvent(event)) {
        expandedUntil.current = 0;
        if (event instanceof WheelEvent && event.deltaY < 0) return;
        setCompact(true);
      }
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('pointerdown', onInteract, { passive: true });
    document.addEventListener('wheel', onInteract, { passive: true });
    document.addEventListener('keydown', onInteract);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('pointerdown', onInteract);
      document.removeEventListener('wheel', onInteract);
      document.removeEventListener('keydown', onInteract);
    };
  }, [pathname]);

  const navItems = [
    { name: 'Home', path: '/app', icon: Home },
    { name: 'Log', path: '/log', icon: PlusCircle },
    { name: 'Calendar', path: '/calendar', icon: CalendarIcon },
    { name: 'Analytics', path: '/analytics', icon: BarChart2 },
  ];

  return (
    <div className="player-bottom-nav fixed bottom-0 left-0 right-0 z-50 pointer-events-none" data-compact={compact}>
      <nav ref={navRef} aria-label="Main navigation" className="mx-auto pointer-events-auto"
        onPointerDown={() => { expandedUntil.current = Date.now() + 900; setCompact(false); }}
        onFocusCapture={() => { expandedUntil.current = Date.now() + 900; setCompact(false); }}
      >
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs>
            <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="0">
              <stop offset="0%" stopColor="#ffe342" />
              <stop offset="100%" stopColor="#ff4824" />
            </linearGradient>
          </defs>
        </svg>
        <ul>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.path || pathname.startsWith(`${item.path}/`);
            
            return (
              <li key={item.name} className="relative">
                <Link 
                  href={item.path}
                  aria-label={item.name}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon size={21} strokeWidth={2} aria-hidden="true" style={isActive ? { stroke: `url(#${gradientId})` } : undefined} />
                  <span className="nav-label" aria-hidden="true">{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
