import { formatDisplayNumber } from '@/lib/format-display-number';
import type { PlayerWellnessMetrics } from '@/components/coach/players/types';

interface WellnessMetricsPanelProps {
  metrics: PlayerWellnessMetrics;
}

interface MetricRow {
  label: string;
  value: number;
  colorClass: string;
}

export function WellnessMetricsPanel({ metrics }: WellnessMetricsPanelProps) {
  const metricRows: MetricRow[] = [
    { label: 'Readiness Score', value: metrics.readinessScore, colorClass: 'bg-[var(--metric-readiness)]' },
    { label: 'Fatigue', value: metrics.fatigue, colorClass: 'bg-[var(--metric-fatigue)]' },
    { label: 'Load Score', value: metrics.loadScore, colorClass: 'bg-[var(--metric-load-score)]' },
  ];

  return (
    <section className="wellness-snapshot glass-card p-4 sm:p-5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300">Wellness Snapshot</h3>
      <div className="wellness-summary mt-3 grid grid-cols-[minmax(0,7fr)_minmax(0,13fr)] gap-2">
        <div className="min-w-0 rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-2 py-2">
          <p className="text-[10px] uppercase tracking-wide text-gray-400">Load Risk</p>
          <p className="mt-0.5 text-xs font-semibold text-white">{metrics.loadRiskLabel}</p>
        </div>
        <div className="min-w-0 rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-2 py-2">
          <p className="break-words text-[10px] uppercase tracking-normal text-gray-400">Recommendation</p>
          <p className="mt-0.5 break-words text-xs font-semibold text-white">{metrics.recommendationLabel ?? 'Not available'}</p>
        </div>
      </div>
      <div className="mt-4 space-y-4">
        {metricRows.map((metric) => (
          <div key={metric.label}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <p className="text-sm text-gray-200">{metric.label}</p>
              <span className="rounded-md border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.06)] px-2 py-0.5 text-xs font-semibold text-white">
                {formatDisplayNumber(metric.value)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[rgba(var(--design-neutral-rgb,255,255,255),0.08)]">
              <div
                className={`h-full rounded-full ${metric.colorClass}`}
                style={{ width: `${Math.min(100, Math.max(0, metric.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
