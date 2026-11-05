// Events span several hour cells; round only their outer edges, not each slice.
export function eventSegmentRadius(cellHour: number, startHour: number, startMinute: number, endHour: number, endMinute: number): string {
  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;
  const top = start >= cellHour * 60 && start < (cellHour + 1) * 60 ? '8px' : '0px';
  const bottom = end > cellHour * 60 && end <= (cellHour + 1) * 60 ? '8px' : '0px';
  return `${top} ${top} ${bottom} ${bottom}`;
}
