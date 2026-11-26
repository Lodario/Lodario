/** Format a metric for display while leaving its source value intact. */
export function formatDisplayNumber(value: number | string | null | undefined): string {
  if (value == null) return '';
  if (typeof value === 'string') {
    if (!/^-?\d+\.\d{2,}$/.test(value)) return value;
    value = Number(value);
  }
  if (!Number.isFinite(value)) return '—';
  const rounded = value.toFixed(1);
  return rounded === '-0.0' ? '0' : rounded.replace(/\.0$/, '');
}
