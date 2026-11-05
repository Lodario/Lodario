'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { getDefaultRouteForRole } from '@/lib/routeRoles';

export function LandingAccountLink({ variant = 'primary', children, className = '' }: {
  variant?: 'primary' | 'signin';
  children?: React.ReactNode;
  className?: string;
}) {
  const { user, userRole } = useAuth();
  const signedIn = Boolean(user && userRole);
  const href = signedIn && userRole ? getDefaultRouteForRole(userRole) : variant === 'signin' ? '/sign-in' : '/player-signup';

  return <Link href={href} data-marketing-transition data-authenticated={signedIn} className={`${variant === 'primary' ? 'landing-button' : 'landing-signin'} ${className}`}>
    {signedIn ? 'Open your workspace' : children ?? (variant === 'signin' ? 'Log in' : 'Get started free')}
    {variant === 'primary' && <ArrowRight size={17} aria-hidden="true" />}
  </Link>;
}
