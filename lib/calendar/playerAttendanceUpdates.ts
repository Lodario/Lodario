import type { AttendanceEventTarget, PlayerEventAttendance } from './attendance';

type Listener = (attendance: PlayerEventAttendance) => void;
const listeners = new Map<string, Set<Listener>>();
const keyFor = (target: AttendanceEventTarget) => `${target.teamId}:${target.eventGroupId}:${target.occurrenceDate}`;

export function subscribeToPlayerAttendance(target: AttendanceEventTarget, listener: Listener) {
  const key = keyFor(target);
  const group = listeners.get(key) || new Set<Listener>();
  group.add(listener);
  listeners.set(key, group);
  return () => {
    group.delete(listener);
    if (!group.size) listeners.delete(key);
  };
}

export function publishPlayerAttendance(target: AttendanceEventTarget, attendance: PlayerEventAttendance) {
  listeners.get(keyFor(target))?.forEach(listener => listener(attendance));
}
