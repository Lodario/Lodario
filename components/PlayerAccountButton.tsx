'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound } from 'lucide-react';
import { useData } from '@/lib/DataContext';

export function PlayerAccountButton() {
  const pathname = usePathname();
  const { profile } = useData();
  const initials = profile?.displayName?.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();

  if (!['/app', '/log', '/calendar', '/analytics'].includes(pathname)) return null;

  return (
    <Link href="/profile" aria-label="Open account and profile" className="app-circle-action player-account-button"
      onClick={() => {
        try { sessionStorage.setItem('lodario:profile-return', pathname); } catch { /* Storage may be unavailable. */ }
      }}
    >
      <span className="app-circle-face" aria-hidden="true">{initials || <UserRound size={19} />}</span>
    </Link>
  );
}
