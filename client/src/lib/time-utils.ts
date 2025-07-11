// Time utility functions for agenda management

export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

export const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
};

export const calculateDuration = (startTime: string, endTime: string): number => {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  return endMinutes - startMinutes;
};

export const calculateEndTime = (startTime: string, duration: number): string => {
  const startMinutes = timeToMinutes(startTime);
  return minutesToTime(startMinutes + duration);
};

export const calculateStartTime = (endTime: string, duration: number): string => {
  const endMinutes = timeToMinutes(endTime);
  return minutesToTime(endMinutes - duration);
};

export const isValidTime = (time: string): boolean => {
  const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
  return timeRegex.test(time);
};

export const formatTimeForInput = (time: string): string => {
  // Ensure time is in HH:MM format for input fields
  if (time.length === 4) {
    return `0${time}`;
  }
  return time;
};