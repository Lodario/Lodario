import { useEffect, useRef } from 'react';

/** Reposition for a new period or reference hour, and keep the visible hour as fluid rows resize. */
export function useCalendarViewport(periodKey: string, initialHour: number, fluidRows = false) {
  const scheduleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = scheduleRef.current;
    if (!container) return;
    const firstRow = container.querySelector<HTMLElement>('[data-hour="0"]');
    const initialRow = container.querySelector<HTMLElement>(`[data-hour="${initialHour}"]`);
    if (!firstRow || !initialRow) return;
    container.scrollTop = initialRow.offsetTop - firstRow.offsetTop;

    if (!fluidRows || typeof ResizeObserver === 'undefined') return;
    let rowHeight = firstRow.getBoundingClientRect().height;
    let visibleHour = rowHeight > 0 ? container.scrollTop / rowHeight : initialHour;
    const rememberPosition = () => {
      // A resize can clamp scrollTop before the observer runs. Only record positions with the previous row size.
      if (rowHeight > 0 && firstRow.getBoundingClientRect().height === rowHeight) {
        visibleHour = container.scrollTop / rowHeight;
      }
    };
    const observer = new ResizeObserver(() => {
      const newHeight = firstRow.getBoundingClientRect().height;
      if (newHeight <= 0 || newHeight === rowHeight) return;
      rowHeight = newHeight;
      container.scrollTop = visibleHour * rowHeight;
      rememberPosition();
    });
    container.addEventListener('scroll', rememberPosition, { passive: true });
    observer.observe(firstRow);
    return () => {
      observer.disconnect();
      container.removeEventListener('scroll', rememberPosition);
    };
  }, [periodKey, initialHour, fluidRows]);
  return scheduleRef;
}
