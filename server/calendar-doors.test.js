import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarStorageKey, isCalendarDayAvailable, readOpenedCalendarDays } from '../src/lib/calendar-doors.js'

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
