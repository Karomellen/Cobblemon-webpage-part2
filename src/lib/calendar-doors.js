export const OPENED_DAY_STORAGE_PREFIX = 'cobblemon-calendar-opened-day-'

export const WRAPS = [
  '/sprites/calendar-wrap-1.webp',
  '/sprites/calendar-wrap-2.webp',
  '/sprites/calendar-wrap-3.webp',
  '/sprites/calendar-wrap-4.webp',
  '/sprites/calendar-wrap-5.webp',
  '/sprites/calendar-wrap-6.webp',
]

export function getCalendarWrap(day) {
  const block = Math.floor((day - 1) / WRAPS.length)
  let previous
  let wraps
  // Shuffle each complete set, then prevent repeats across set boundaries.
  for (let current = 0; current <= block; current++) {
    let seed = Math.imul(current + 1, 0x9e3779b9) >>> 0
    wraps = [...WRAPS]
    for (let i = wraps.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const j = Math.floor((seed / 0x100000000) * (i + 1))
      ;[wraps[i], wraps[j]] = [wraps[j], wraps[i]]
    }
    if (wraps.length > 1 && wraps[0] === previous) {
      ;[wraps[0], wraps[1]] = [wraps[1], wraps[0]]
    }
    previous = wraps[wraps.length - 1]
  }
  return wraps[(day - 1) % WRAPS.length]
}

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
