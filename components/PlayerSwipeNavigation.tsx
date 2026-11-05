'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createPageWheelGesture, PLAYER_NAVIGATION_PATHS, swipeDestination } from '@/lib/player-navigation';

const OPEN_CONTENT = '[data-player-navigation-blocked], dialog[open], [role="dialog"], [aria-modal="true"], [role="menu"], [role="listbox"], [aria-expanded="true"]';
const OWN_GESTURE = 'input, textarea, select, button, a, [contenteditable="true"], [role="slider"], [data-page-swipe-ignore]';

function ownsGesture(target: EventTarget | null, shell: Element): boolean {
  if (!(target instanceof Element) || !shell.contains(target)) return true;
  if (target.closest(OWN_GESTURE)) return true;
  for (let node: Element | null = target; node && node !== shell; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
}

export function PlayerSwipeNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const current = useRef({ pathname, router });
  current.current = { pathname, router };

  useEffect(() => {
    const shell = document.querySelector('.player-app-shell');
    if (!shell) return;
    const allowed = () => PLAYER_NAVIGATION_PATHS.some(path => path === current.current.pathname)
      && !new URLSearchParams(window.location.search).has('open')
      && !Array.from(document.querySelectorAll(OPEN_CONTENT)).some(element =>
        element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden');
    let touch: { x: number; y: number; started: number; path: string; horizontal: boolean } | null = null;
    const wheelGesture = createPageWheelGesture();
    const onTouchStart = (event: TouchEvent) => {
      touch = null;
      if (event.touches.length !== 1 || !allowed() || ownsGesture(event.target, shell)) return;
      const point = event.touches[0];
      // Leave the screen edges to the phone's back/home gestures.
      if (point.clientX < 20 || point.clientX > window.innerWidth - 20) return;
      touch = { x: point.clientX, y: point.clientY, started: performance.now(), path: current.current.pathname, horizontal: false };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!touch) return;
      if (event.touches.length !== 1 || !allowed() || touch.path !== current.current.pathname) { touch = null; return; }
      const dx = Math.abs(event.touches[0].clientX - touch.x);
      const dy = Math.abs(event.touches[0].clientY - touch.y);
      if (!touch.horizontal && Math.max(dx, dy) > 12) {
        if (dx <= dy * 1.4) { touch = null; return; }
        touch.horizontal = true;
      }
      if (touch.horizontal && event.cancelable) event.preventDefault();
    };
    const onTouchEnd = (event: TouchEvent) => {
      const gesture = touch;
      touch = null;
      if (!gesture || !allowed() || gesture.path !== current.current.pathname || event.changedTouches.length !== 1) return;
      const point = event.changedTouches[0];
      const destination = swipeDestination(gesture.path, point.clientX - gesture.x, point.clientY - gesture.y, performance.now() - gesture.started);
      if (destination) {
        if (event.cancelable) event.preventDefault();
        current.current.router.push(destination);
      }
    };
    const onTouchCancel = () => { touch = null; };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !allowed() || ownsGesture(event.target, shell) || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.4) return;
      if (event.cancelable) event.preventDefault();
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? shell.clientWidth : 1;
      const destination = wheelGesture(current.current.pathname, event.deltaX * scale, event.deltaY * scale, performance.now());
      if (destination) current.current.router.push(destination);
    };
    shell.addEventListener('touchstart', onTouchStart as EventListener, { passive: true });
    shell.addEventListener('touchmove', onTouchMove as EventListener, { passive: false });
    shell.addEventListener('touchend', onTouchEnd as EventListener, { passive: false });
    shell.addEventListener('touchcancel', onTouchCancel);
    shell.addEventListener('wheel', onWheel as EventListener, { passive: false });
    return () => {
      shell.removeEventListener('touchstart', onTouchStart as EventListener);
      shell.removeEventListener('touchmove', onTouchMove as EventListener);
      shell.removeEventListener('touchend', onTouchEnd as EventListener);
      shell.removeEventListener('touchcancel', onTouchCancel);
      shell.removeEventListener('wheel', onWheel as EventListener);
    };
  }, []);

  return null;
}
