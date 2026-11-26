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

  if (variant === 'signin') {
    return <Link href="/sign-in" data-marketing-transition className={`landing-signin ${className}`}>{children ?? 'Log in'}</Link>;
  }

  const workspaceHref = user && userRole ? getDefaultRouteForRole(userRole) : null;

  const accountLink = <Link href={workspaceHref ?? '/player-signup'} data-marketing-transition className={`landing-button ${className}`}>
    {workspaceHref ? 'Open your workspace' : children ?? 'Get started free'}
    <ArrowRight size={17} aria-hidden="true" />
  </Link>;

  if (!workspaceHref) return accountLink;

  return <span className="landing-account-actions">
    {accountLink}
    <Link href="/player-signup" className="landing-signup-link" data-marketing-transition>Sign Up</Link>
  </span>;
}
