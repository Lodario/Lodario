export const PLAYER_NAVIGATION_PATHS = ['/app', '/log', '/calendar', '/analytics'] as const;

export function adjacentPlayerPage(pathname: string, direction: number): string | null {
  const index = PLAYER_NAVIGATION_PATHS.findIndex(path => path === pathname);
  return index < 0 ? null : PLAYER_NAVIGATION_PATHS[index + direction] ?? null;
}

export function swipeDestination(pathname: string, dx: number, dy: number, elapsed: number): string | null {
  if (elapsed > 800 || Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.4) return null;
  return adjacentPlayerPage(pathname, dx < 0 ? 1 : -1);
}

// Keep wheel momentum from skipping several pages. A new gesture needs a pause.
export function createPageWheelGesture() {
  let lastTime = -Infinity;
  let distance = 0;
  let navigated = false;
  return (pathname: string, dx: number, dy: number, now: number): string | null => {
    if (now - lastTime > 250) { distance = 0; navigated = false; }
    lastTime = now;
    if (navigated || Math.abs(dx) <= Math.abs(dy) * 1.4) return null;
    if (Math.sign(dx) !== Math.sign(distance)) distance = 0;
    distance += dx;
    if (Math.abs(distance) < 90) return null;
    navigated = true;
    return adjacentPlayerPage(pathname, distance > 0 ? 1 : -1);
  };
}
