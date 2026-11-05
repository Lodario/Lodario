export function getMarketingTransitionTarget(href, origin, currentPath) {
  const routes = ['/', '/login', '/sign-in', '/player-signup'];
  if (!routes.includes(currentPath)) return null;
  try {
    const target = new URL(href, origin);
    if (target.origin !== origin || target.hash || !routes.includes(target.pathname) || target.pathname === currentPath) return null;
    return `${target.pathname}${target.search}`;
  } catch {
    return null;
  }
}
