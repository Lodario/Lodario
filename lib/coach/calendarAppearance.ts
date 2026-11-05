export const defaultCoachEventTypes = [
  { id: 'training', name: 'Training', color: '#22c55e', isActivity: true },
  { id: 'game', name: 'Game', color: '#ff6b6b', isActivity: true },
  { id: 'cardio', name: 'Cardio', color: '#38bdf8', isActivity: true },
  { id: 'hiit', name: 'HIIT/Plyos', color: '#f97316', isActivity: true },
  { id: 'gym', name: 'Gym', color: '#845ef7', isActivity: true },
  { id: 'recovery', name: 'Recovery', color: '#38bdf8', isActivity: true },
  { id: 'solo', name: 'Solo', color: '#ffd43b', isActivity: true },
  { id: 'meeting', name: 'Meeting', color: '#adb5bd', isActivity: false },
  { id: 'injury-prevention', name: 'Injury-prevention', color: '#14b8a6', isActivity: true },
  { id: 'other', name: 'Other', color: '#adb5bd', isActivity: false },
] as const;

export function getCoachEventTypeColors(customTypes: ReadonlyArray<{ id: string; color: string }> = []): Record<string, string> {
  return Object.fromEntries([...defaultCoachEventTypes, ...customTypes].map((type) => [type.id, type.color]));
}

const defaultColors = getCoachEventTypeColors();
const aliases: Record<string, string> = { 'team-training': 'training', 'personal-training': 'solo', match: 'game' };

export function getCoachCalendarEventColor(type: string, eventTypeId?: string, colors: Record<string, string> = {}): string {
  const id = eventTypeId || type;
  return colors[id] ?? defaultColors[aliases[id] ?? id] ?? colors[type] ?? defaultColors[type] ?? defaultColors.other;
}

export function getCoachDraftOutline(isDraft?: boolean) {
  return isDraft ? { outline: '2px dashed var(--foreground)', outlineOffset: '-2px' } : {};
}

export function getCoachPlayerEventAppearance(event: {
  coachManaged?: boolean;
  isDraft?: boolean;
  startHour: number;
  endHour: number;
  endMinute: number;
}, hour: number, color: string) {
  if (event.isDraft) return { backgroundColor: color, ...getCoachDraftOutline(true) };
  if (event.coachManaged === true) return { backgroundColor: color };
  const lastHour = event.endMinute === 0 ? event.endHour - 1 : event.endHour;
  return {
    backgroundColor: 'color-mix(in srgb, ' + color + ' 45%, transparent)',
    borderColor: color,
    borderStyle: 'solid',
    borderLeftWidth: '2px',
    borderRightWidth: '2px',
    borderTopWidth: hour === event.startHour ? '2px' : '0px',
    borderBottomWidth: hour === lastHour ? '2px' : '0px',
  };
}
