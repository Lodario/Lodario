import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePersistedState } from '@/lib/usePersistedState';

const PREVIEW_COUNT = 3;
const EMPTY_SEEN_KEYS: string[] = [];

export function DashboardUpdates<T extends { readKey: string }>({
  items,
  label,
  storageKey,
  renderItem,
}: {
  items: T[];
  label: string;
  storageKey: string;
  renderItem: (item: T) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [seenKeys, setSeenKeys] = usePersistedState<string[]>(storageKey, EMPTY_SEEN_KEYS, { storage: 'local' });
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const hasMore = items.length > PREVIEW_COUNT;
  const showAll = expanded && hasMore;
  const visibleItems = showAll ? items : items.slice(0, PREVIEW_COUNT);
  const seen = new Set(Array.isArray(seenKeys) ? seenKeys : []);
  const unreadCount = items.filter(item => !seen.has(item.readKey)).length;

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const rows = list.querySelectorAll<HTMLElement>('[data-dashboard-update]');
    const markSeen = (keys: string[]) => {
      if (!keys.length) return;
      setSeenKeys(previous => {
        const current = Array.isArray(previous) ? previous : [];
        const next = Array.from(new Set([...current, ...keys]));
        return next.length === current.length ? current : next;
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      markSeen(Array.from(rows, row => row.dataset.dashboardUpdate ?? '').filter(Boolean));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      const seenRows = entries.filter(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5);
      markSeen(seenRows.flatMap(({ target }) => (target as HTMLElement).dataset.dashboardUpdate || []));
      seenRows.forEach(({ target }) => observer.unobserve(target));
    }, { threshold: 0.5 });
    rows.forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [items, showAll, setSeenKeys]);

  return (
    <>
      <div ref={listRef} id={listId} role={showAll ? 'region' : undefined}
        aria-label={showAll ? label : undefined} tabIndex={showAll ? 0 : undefined}
        className={`space-y-2.5 ${showAll ? 'max-h-96 overflow-y-auto overscroll-contain pr-1' : ''}`}>
        {visibleItems.map(item => (
          <div key={item.readKey} data-dashboard-update={item.readKey}>{renderItem(item)}</div>
        ))}
      </div>
      {hasMore && (
        <button type="button" aria-expanded={showAll} aria-controls={listId}
          aria-label={showAll ? `Show fewer ${label}` : `Show more ${label}, ${unreadCount} unread`}
          onClick={() => {
            if (showAll && listRef.current) listRef.current.scrollTop = 0;
            setExpanded(!showAll);
          }}
          className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-gray-300 transition-colors hover:bg-[rgba(var(--design-neutral-rgb,255,255,255),0.07)] hover:text-white">
          {showAll ? 'Show less' : <>Show more <strong className="font-bold text-white">({unreadCount})</strong></>}
          <ChevronDown size={14} aria-hidden="true" className={showAll ? 'rotate-180' : undefined} />
        </button>
      )}
    </>
  );
}
