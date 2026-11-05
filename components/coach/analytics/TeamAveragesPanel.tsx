import type { TeamAverageMetric } from '@/components/coach/calendar/types';

interface TeamAveragesPanelProps {
  metrics: TeamAverageMetric[];
  graphNumber?: number;
  className?: string;
}

export function TeamAveragesPanel({ metrics, graphNumber = 6, className }: TeamAveragesPanelProps) {
  return (
    <section className={`glass-card relative p-4 sm:p-5 ${className ?? ''}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300">Team Averages</h3>
        <span className="rounded-md border border-[rgba(var(--design-neutral-rgb,255,255,255),0.15)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.06)] px-2 py-0.5 text-xs font-bold text-white">
          {graphNumber}
        </span>
      </div>

      {metrics.length === 0 ? (
        <p className="text-sm text-gray-400">
          No team averages yet. Wellness metrics reflect players who logged; training load appears once sessions are recorded.
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
          {metrics.map((metric) => (
            <article
              key={metric.label}
              className="min-w-0 rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-2.5 py-2"
            >
              <p
                className="text-[10px] uppercase tracking-wide text-gray-400 [overflow-wrap:anywhere]"
                title={metric.label === 'Average Load' ? 'Total seven-day training load divided by all players on the team.' : undefined}
              >
                {metric.label === 'Average Load' ? 'Average Load (7 days)' : metric.label}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-white [overflow-wrap:anywhere]">{metric.value}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
