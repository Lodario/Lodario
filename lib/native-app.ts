export const NATIVE_APP_USER_AGENT = 'LodarioNative/1';
export const NATIVE_APP_ENTRY = '/native';
export const NATIVE_SIGN_IN = '/sign-in';

const marketingPaths = ['/', '/beta', '/signup-preview'];
const accountHistoryKey = 'lodario:native-has-account';

export function isMarketingPath(pathname: string) {
  return marketingPaths.includes(pathname);
}

export function hasNativeAppUserAgent(userAgent: string | null) {
  return userAgent?.split(/\s+/).includes(NATIVE_APP_USER_AGENT) ?? false;
}

export function isNativeApp() {
  if (typeof window === 'undefined') return false;
  const nativeWindow = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  return hasNativeAppUserAgent(window.navigator?.userAgent ?? null)
    || nativeWindow.Capacitor?.isNativePlatform?.() === true;
}

export function rememberNativeAccount() {
  if (!isNativeApp()) return;
  try { window.localStorage.setItem(accountHistoryKey, '1'); } catch {}
}

export function getNativeSignedOutRoute() {
  try {
    if (window.localStorage.getItem(accountHistoryKey) === '1') return NATIVE_SIGN_IN;
  } catch {}
  return '/player-signup';
}

// Older Play Store builds launch at /. The bridge is injected before the page
// runs, so redirect before any marketing markup is painted.
export const nativeAppBootstrap = `
  if (${JSON.stringify(marketingPaths)}.includes(location.pathname) &&
      window.Capacitor?.isNativePlatform?.() === true) {
    document.documentElement.style.visibility = 'hidden';
    location.replace(${JSON.stringify(NATIVE_APP_ENTRY)} + location.search + location.hash);
  }
`;
