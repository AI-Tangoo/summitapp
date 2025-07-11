export function timeToMinutes(time: string): number {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

export function isValidTime(time: string): boolean {
  if (!time) return false;
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
  return timeRegex.test(time);
}

export function addMinutesToTime(time: string, minutes: number): string {
  if (!time) return '';
  const totalMinutes = timeToMinutes(time) + minutes;
  return minutesToTime(totalMinutes);
}

export function calculateDuration(startTime: string, endTime: string): number {
  if (!startTime || !endTime) return 0;
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  return end - start;
}

export function calculateEndTime(startTime: string, duration: number): string {
  if (!startTime || !duration) return '';
  const totalMinutes = timeToMinutes(startTime) + duration;
  return minutesToTime(totalMinutes);
}

export function calculateStartTime(endTime: string, duration: number): string {
  if (!endTime || !duration) return '';
  const totalMinutes = timeToMinutes(endTime) - duration;
  return minutesToTime(totalMinutes);
}

export function formatTimeForInput(time: string): string {
  if (!time) return '';
  // Ensure time is in HH:MM format
  const [hours, minutes] = time.split(':');
  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}