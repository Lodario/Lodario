import { chartPoint, chartActivePoint } from '@/lib/chartPoints';
import { coachTextColor } from '@/lib/coach/theme';
import { formatDisplayNumber } from '@/lib/format-display-number';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface AnalyticsSeries {
  dataKey: string;
  name: string;
  color: string;
  type?: 'line' | 'bar';
  yAxisId?: 'left' | 'right';
}

interface PlayerAnalyticsChartProps {
  graphNumber: number;
  title: string;
  data: Array<Record<string, string | number | null>>;
  series: AnalyticsSeries[];
  leftDomain?: [number, number];
  rightDomain?: [number, number];
  footerNote?: string;
  interactiveLegend?: boolean;
}

interface TooltipPortalPayloadItem {
  name?: string | number;
  value?: string | number | ReadonlyArray<string | number>;
  color?: string;
}

interface TooltipPortalProps {
  active?: boolean;
  coordinate?: { x?: number; y?: number };
  label?: string | number;
  payload?: ReadonlyArray<TooltipPortalPayloadItem>;
  chartContainer: HTMLDivElement | null;
}

function ChartTooltipPortal({ active, coordinate, label, payload, chartContainer }: TooltipPortalProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{ left: number; top: number; maxWidth: number } | null>(null);
  const showTooltip = Boolean(active && coordinate && payload?.length && chartContainer);
  const x = coordinate?.x ?? 0;
  const y = coordinate?.y ?? 0;

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (!showTooltip || !tooltip || !chartContainer) return;

    const positionTooltip = () => {
      const margin = 8;
      const offset = 12;
      const viewport = window.visualViewport;
      const leftEdge = (viewport?.offsetLeft ?? 0) + margin;
      const layoutWidth = document.documentElement.clientWidth;
      const rightEdge = Math.min(layoutWidth, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? layoutWidth)) - margin;
      const maxWidth = Math.max(0, Math.min(240, rightEdge - leftEdge));
      tooltip.style.maxWidth = `${maxWidth}px`;

      // Measure the box at its natural width before moving it. Its transform
      // changes where it paints without shrinking its layout width at the edge.
      const { width } = tooltip.getBoundingClientRect();
      const chartBounds = chartContainer.getBoundingClientRect();
      const anchorX = chartBounds.left + x;
      const rightStart = anchorX + offset;
      const lastStart = rightEdge - width;
      const preferredStart = rightStart <= lastStart ? rightStart : anchorX - offset - width;
      const left = Math.max(leftEdge, Math.min(lastStart, preferredStart));
      const top = chartBounds.top + y + offset;
      setPlacement(previous => previous?.left === left && previous.top === top && previous.maxWidth === maxWidth
        ? previous : { left, top, maxWidth });
    };

    positionTooltip();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionTooltip);
    observer?.observe(tooltip);
    observer?.observe(chartContainer);
    window.addEventListener('resize', positionTooltip);
    window.addEventListener('scroll', positionTooltip, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', positionTooltip);
    viewport?.addEventListener('scroll', positionTooltip);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', positionTooltip);
      window.removeEventListener('scroll', positionTooltip, true);
      viewport?.removeEventListener('resize', positionTooltip);
      viewport?.removeEventListener('scroll', positionTooltip);
    };
  }, [chartContainer, showTooltip, x, y, label, payload]);

  if (!showTooltip || !payload || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={tooltipRef}
      className="pointer-events-none rounded-[10px] border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--surface-shell-rgb),0.98)] p-3 text-xs shadow-[0_18px_36px_rgba(0,0,0,0.42)]"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        width: 'max-content',
        maxWidth: placement?.maxWidth ?? 240,
        overflowWrap: 'anywhere',
        visibility: placement ? 'visible' : 'hidden',
        transform: placement ? `translate(${placement.left}px, ${placement.top}px)` : undefined,
        zIndex: 2147483647,
      }}
    >
      <p className="mb-2 text-sm font-semibold text-white">{formatDisplayNumber(label)}</p>
      <div className="space-y-2">
        {payload.map((item) => (
          <p key={`${item.name}-${item.value}`} className="font-semibold" style={{ color: coachTextColor(item.color) }}>
            {formatDisplayNumber(item.name)} : {typeof item.value === 'object'
              ? item.value.map(formatDisplayNumber).join('–')
              : formatDisplayNumber(item.value)}
          </p>
        ))}
      </div>
    </div>,
    document.body
  );
}

export function PlayerAnalyticsChart({
  graphNumber,
  title,
  data,
  series,
  leftDomain,
  rightDomain,
  footerNote,
  interactiveLegend = false,
}: PlayerAnalyticsChartProps) {
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const hasBars = series.some((item) => item.type === 'bar');
  const hasRightAxis = series.some((item) => item.yAxisId === 'right');
  const isSeriesHidden = (dataKey: string) => interactiveLegend && hiddenSeries.has(dataKey);
  const toggleSeries = (dataKey: string) => {
    if (!interactiveLegend) return;

    setHiddenSeries((current) => {
      const next = new Set(current);
      if (next.has(dataKey)) {
        next.delete(dataKey);
      } else {
        next.add(dataKey);
      }
      return next;
    });
  };
  const legendContent = interactiveLegend
    ? () => (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 pt-1 text-[10px]">
          {series.map((item) => {
            const isHidden = isSeriesHidden(item.dataKey);

            return (
              <button
                key={item.dataKey}
                type="button"
                aria-pressed={!isHidden}
                onClick={() => toggleSeries(item.dataKey)}
                className={`flex touch-manipulation items-center gap-1.5 rounded-full px-1.5 py-1 transition-opacity ${
                  isHidden ? 'opacity-50 grayscale' : 'opacity-100'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: isHidden ? 'rgba(var(--design-muted-rgb,156,163,175),0.75)' : item.color }}
                />
                <span className={isHidden ? 'text-gray-500' : 'text-gray-300'}>{item.name}</span>
              </button>
            );
          })}
        </div>
      )
    : undefined;

  return (
    <article className="glass-card relative h-72 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300">{title}</h3>
        <span className="rounded-md border border-[rgba(var(--design-neutral-rgb,255,255,255),0.15)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.06)] px-2 py-0.5 text-xs font-bold text-white">
          {graphNumber}
        </span>
      </div>

      <div ref={chartContainerRef} className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {hasBars ? (
            <ComposedChart data={data} margin={{ top: 4, right: hasRightAxis ? 8 : 0, left: -20, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(var(--design-neutral-rgb,255,255,255),0.06)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--design-chart-axis,gray)" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis
                tickFormatter={formatDisplayNumber}
                yAxisId="left"
                stroke="var(--design-chart-axis,gray)"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                domain={leftDomain}
              />
              {hasRightAxis ? (
                <YAxis
                  tickFormatter={formatDisplayNumber}
                  yAxisId="right"
                  orientation="right"
                  stroke="var(--design-chart-axis,gray)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={rightDomain}
                />
              ) : null}
              <Tooltip
                content={(props) => (
                  <ChartTooltipPortal
                    active={props.active}
                    coordinate={props.coordinate}
                    label={props.label}
                    payload={props.payload}
                    chartContainer={chartContainerRef.current}
                  />
                )}
              />
              <Legend wrapperStyle={{ fontSize: '10px' }} iconType="circle" content={legendContent} formatter={(value, entry) => <span className="font-semibold" style={{ color: coachTextColor(entry.color) }}>{value}</span>} />
              {series.map((item) =>
                item.type === 'bar' ? (
                  <Bar
                    key={item.dataKey}
                    yAxisId={item.yAxisId ?? 'left'}
                    dataKey={item.dataKey}
                    name={item.name}
                    fill={item.color}
                    fillOpacity={0.62}
                    hide={isSeriesHidden(item.dataKey)}
                    radius={[4, 4, 0, 0]}
                    barSize={12}
                  />
                ) : (
                  <Line
                    key={item.dataKey}
                    yAxisId={item.yAxisId ?? 'left'}
                    type="monotone"
                    dataKey={item.dataKey}
                    name={item.name}
                    stroke={item.color}
                    strokeWidth={2.2}
                    dot={chartPoint}
                    activeDot={chartActivePoint}
                    hide={isSeriesHidden(item.dataKey)}
                  />
                )
              )}
            </ComposedChart>
          ) : (
            <LineChart data={data} margin={{ top: 4, right: hasRightAxis ? 8 : 0, left: -20, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(var(--design-neutral-rgb,255,255,255),0.06)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--design-chart-axis,gray)" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis
                tickFormatter={formatDisplayNumber}
                yAxisId="left"
                stroke="var(--design-chart-axis,gray)"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                domain={leftDomain}
              />
              {hasRightAxis ? (
                <YAxis
                  tickFormatter={formatDisplayNumber}
                  yAxisId="right"
                  orientation="right"
                  stroke="var(--design-chart-axis,gray)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={rightDomain}
                />
              ) : null}
              <Tooltip
                content={(props) => (
                  <ChartTooltipPortal
                    active={props.active}
                    coordinate={props.coordinate}
                    label={props.label}
                    payload={props.payload}
                    chartContainer={chartContainerRef.current}
                  />
                )}
              />
              <Legend wrapperStyle={{ fontSize: '10px' }} iconType="circle" content={legendContent} formatter={(value, entry) => <span className="font-semibold" style={{ color: coachTextColor(entry.color) }}>{value}</span>} />
              {series.map((item) => (
                <Line
                  key={item.dataKey}
                  yAxisId={item.yAxisId ?? 'left'}
                  type="monotone"
                  dataKey={item.dataKey}
                  name={item.name}
                  stroke={item.color}
                  strokeWidth={2.2}
                  dot={chartPoint}
                    activeDot={chartActivePoint}
                  hide={isSeriesHidden(item.dataKey)}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {footerNote ? <p className="mt-2 text-[11px] text-gray-400">{footerNote}</p> : null}
    </article>
  );
}
