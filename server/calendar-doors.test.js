import test from 'node:test'
import assert from 'node:assert/strict'
import { WRAPS, calendarStorageKey, getCalendarWrap, isCalendarDayAvailable, readOpenedCalendarDays } from '../src/lib/calendar-doors.js'

test('calendar wraps are stable, evenly distributed, and never repeat on adjacent days', () => {
  const days = Array.from({ length: 31 }, (_, index) => getCalendarWrap(index + 1))
  assert.deepEqual(days, Array.from({ length: 31 }, (_, index) => getCalendarWrap(index + 1)))
  assert.ok(days.every((wrap, index) => WRAPS.includes(wrap) && (index === 0 || wrap !== days[index - 1])))
  const counts = WRAPS.map((wrap) => days.filter((day) => day === wrap).length)
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1)
})

test('calendar doors unlock at local midnight and remain locked before their date', () => {
  assert.equal(isCalendarDayAvailable(5, new Date(2026, 11, 4, 23, 59, 59)), false)
  assert.equal(isCalendarDayAvailable(5, new Date(2026, 11, 5)), true)
  assert.equal(isCalendarDayAvailable(5, new Date(2026, 0, 5)), false)
})

test('opened doors are keyed by year and retain legacy 2026 opens only', () => {
  const entries = new Map([
    [calendarStorageKey(5, 2026), 'true'],
    ['cobblemon-calendar-opened-day-4', 'true'],
  ])
  const storage = { getItem: (key) => entries.get(key) ?? null }
  assert.equal(calendarStorageKey(5, 2026), 'cobblemon-calendar-opened-day-2026-12-05')
  assert.deepEqual([...readOpenedCalendarDays(storage, [4, 5, 6], 2026)], [4, 5])
  assert.deepEqual([...readOpenedCalendarDays(storage, [4, 5, 6], 2027)], [])
})
