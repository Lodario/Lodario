'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getMarketingTransitionTarget } from '@/lib/marketingNavigation.mjs';
import { isNativeApp } from '@/lib/native-app';

/** Progressive enhancement for the public landing/account handoff only. */
export function MarketingTransitions() {
  const pathname = usePathname();
  const router = useRouter();
  const commitRef = useRef<(() => void) | null>(null);
  const timeoutRef = useRef<number>();
  const activeRef = useRef(false);

  useLayoutEffect(() => {
    commitRef.current?.();
    commitRef.current = null;
    window.clearTimeout(timeoutRef.current);
  }, [pathname]);

  useEffect(() => {
    const transitionDocument = document as Document & {
      startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> };
    };
    if (isNativeApp() || !transitionDocument.startViewTransition || !['/', '/login', '/sign-in', '/player-signup'].includes(pathname)) return;

    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || activeRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-marketing-transition]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const target = getMarketingTransitionTarget(link.href, window.location.origin, pathname);
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      activeRef.current = true;
      document.documentElement.dataset.marketingTransition = 'true';
      try {
        const transition = transitionDocument.startViewTransition!(() => new Promise<void>(resolve => {
          commitRef.current = resolve;
          // A slow navigation must not hold the visual snapshot indefinitely.
          timeoutRef.current = window.setTimeout(resolve, 4000);
          router.push(target);
        }));
        void transition.finished.catch(() => {}).finally(() => {
          activeRef.current = false;
          delete document.documentElement.dataset.marketingTransition;
        });
      } catch {
        activeRef.current = false;
        delete document.documentElement.dataset.marketingTransition;
        router.push(target);
      }
    };

    document.addEventListener('click', navigate, true);
    return () => document.removeEventListener('click', navigate, true);
  }, [pathname, router]);

  useEffect(() => () => {
    window.clearTimeout(timeoutRef.current);
    commitRef.current?.();
    delete document.documentElement.dataset.marketingTransition;
  }, []);

  return null;
}
