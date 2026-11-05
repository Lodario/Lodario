/** Stronger coach text colours; chart strokes/fills retain their original palette. */
export function coachTextColor(color?: string): string | undefined {
  if (!color) return undefined;
  const token = /^var\((--[\w-]+)\)$/.exec(color)?.[1];
  return token
    ? `var(--text-${token.slice(2)}, ${color})`
    : `color-mix(in srgb, ${color} var(--design-coloured-text-mix, 100%), black)`;
}
