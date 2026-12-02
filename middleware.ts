import { NextRequest, NextResponse } from 'next/server';
import { getPublicBetaDisabledRouteRule } from '@/lib/betaScope.mjs';
import { hasNativeAppUserAgent, isMarketingPath, NATIVE_APP_ENTRY } from '@/lib/native-app';

export function middleware(request: NextRequest) {
  if (isMarketingPath(request.nextUrl.pathname) && hasNativeAppUserAgent(request.headers.get('user-agent'))) {
    // Keep the WebView on its exact origin so its existing auth storage is available.
    const destination = request.nextUrl.clone();
    destination.pathname = NATIVE_APP_ENTRY;
    return NextResponse.rewrite(destination, {
      headers: { 'Cache-Control': 'private, no-store', Vary: 'User-Agent' },
    });
  }

  const rule = getPublicBetaDisabledRouteRule(request.nextUrl.pathname);

  if (!rule) {
    return NextResponse.next();
  }

  if (rule.kind === 'api' || !rule.redirectTo) {
    return new NextResponse(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = rule.redirectTo;
  redirectUrl.search = '';
  return NextResponse.redirect(redirectUrl, 307);
}

export const config = {
  matcher: [
    '/',
    '/beta',
    '/signup-preview',
    '/api/guardian/:path*',
    '/coach/guardians/:path*',
    '/profile/guardians/:path*',
    '/guardian/:path*',
  ],
};
