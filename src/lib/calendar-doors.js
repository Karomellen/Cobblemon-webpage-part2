export const OPENED_DAY_STORAGE_PREFIX = 'cobblemon-calendar-opened-day-'

export function isCalendarDayAvailable(day, today) {
  return today >= new Date(today.getFullYear(), 11, day)
}

export function calendarStorageKey(day, year) {
  return `${OPENED_DAY_STORAGE_PREFIX}${year}-12-${String(day).padStart(2, '0')}`
}

export function readOpenedCalendarDays(storage, days, year) {
  return new Set(days.filter((day) => (
    storage.getItem(calendarStorageKey(day, year)) === 'true'
    || (year === 2026 && storage.getItem(`${OPENED_DAY_STORAGE_PREFIX}${day}`) === 'true')
  )))
}
