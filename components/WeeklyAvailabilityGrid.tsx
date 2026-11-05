'use client';

import React from 'react';
import { WeeklyAvailability } from '@/lib/types';
import {
  AVAILABILITY_HOURS,
  DAY_LABELS_SHORT,
  ISO_WEEKDAYS,
  formatHourLabel,
} from '@/lib/onboarding';

interface WeeklyAvailabilityGridProps {
  value: WeeklyAvailability;
  onChange: (next: WeeklyAvailability) => void;
}

/**
 * Mobile-friendly weekly availability grid.
 *
 * Each cell represents an (ISO weekday, hour) pair. Tapping toggles that
 * specific block, mirroring how time blocks are selected in the calendar.
 */
export function WeeklyAvailabilityGrid({ value, onChange }: WeeklyAvailabilityGridProps) {
  const isSelected = (day: number, hour: number): boolean => {
    return !!value[day]?.includes(hour);
  };

  const toggle = (day: number, hour: number) => {
    const current = value[day] ? [...value[day]] : [];
    const idx = current.indexOf(hour);
    if (idx >= 0) current.splice(idx, 1);
    else current.push(hour);
    current.sort((a, b) => a - b);
    onChange({ ...value, [day]: current });
  };

  return (
    <div className="weekly-availability-grid glass-card w-full min-w-0 p-2" role="group" aria-label="Weekly availability">
      {/* Header row */}
      <div className="grid grid-cols-[32px_repeat(7,minmax(0,1fr))] gap-0.5 mb-1">
        <div aria-hidden="true" />
        {ISO_WEEKDAYS.map((day, idx) => (
          <div
            key={day}
            className="min-w-0 text-center text-[9px] font-bold uppercase text-gray-300"
          >
            {DAY_LABELS_SHORT[idx]}
          </div>
        ))}
      </div>

      {/* Rows */}
      <div className="space-y-1">
        {AVAILABILITY_HOURS.map(hour => (
          <div
            key={hour}
            className="grid grid-cols-[32px_repeat(7,minmax(0,1fr))] gap-0.5 items-stretch"
          >
            <div className="text-[9px] text-gray-400 font-medium pr-1 flex items-center justify-end whitespace-nowrap">
              {formatHourLabel(hour)}
            </div>
            {ISO_WEEKDAYS.map(day => {
              const selected = isSelected(day, hour);
              return (
                <button
                  key={`${day}-${hour}`}
                  type="button"
                  onClick={() => toggle(day, hour)}
                  aria-pressed={selected}
                  aria-label={`${DAY_LABELS_SHORT[day - 1]} ${formatHourLabel(hour)}`}
                  className={`h-7 min-w-0 rounded transition-colors border ${
                    selected
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
                      : 'bg-[rgba(255,255,255,0.04)] border-[rgba(255,255,255,0.08)] hover:border-[var(--accent-secondary)]'
                  }`}
                />
              );
            })}
          </div>
        ))}
      </div>

      <p className="text-[11px] text-gray-500 mt-3 leading-relaxed">
        Tap a block to mark yourself as available. Tap again to deselect.
      </p>
    </div>
  );
}
