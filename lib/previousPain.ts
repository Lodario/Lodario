import { format, parseISO, subDays } from 'date-fns';
import type { TrainingLog, WellnessLog } from './types';

export interface PreviousPain { level: number; notes: string; injury: boolean }

export function getPreviousPain(date: string, wellness: Record<string, WellnessLog>, training: TrainingLog[], options: { includeToday?: boolean; excludeId?: string } = {}): PreviousPain | undefined {
  const yesterday = format(subDays(parseISO(date), 1), 'yyyy-MM-dd');
  const reports = [
    ...Object.values(wellness),
    ...training.filter(log => log.id !== options.excludeId),
  ].filter(log => log.date >= yesterday && (options.includeToday ? log.date <= date : log.date < date)
    && log.painActive && (log.painLevel ?? 0) > 0)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.painLevel ?? 0) - (a.painLevel ?? 0));
  const previous = reports[0];
  return previous ? { level: previous.painLevel!, notes: previous.painNotes || '', injury: previous.isInjury ?? false } : undefined;
}
