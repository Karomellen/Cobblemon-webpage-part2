import test from 'node:test'
import assert from 'node:assert/strict'
import { CHRISTMAS_CALENDAR } from '../src/data/christmasCalendar.js'
import { resolveCalendarAvatars } from './archive.js'

test('resolves calendar avatar URLs keyed by day', async () => {
  const fetchedIds = []
  const avatars = await resolveCalendarAvatars({
    users: {
      fetch: async (discordId) => {
        fetchedIds.push(discordId)
        return {
          displayAvatarURL: ({ size }) => `https://avatar.test/${discordId}?size=${size}`,
        }
      },
    },
  })

  assert.equal(fetchedIds.length, CHRISTMAS_CALENDAR.length + 1)
  assert.equal(avatars[1], `https://avatar.test/${CHRISTMAS_CALENDAR[0].discordId}?size=128`)
  assert.equal(avatars[22], `https://avatar.test/${CHRISTMAS_CALENDAR[21].discordId}?size=128`)
  assert.deepEqual(avatars[8], [
    `https://avatar.test/${CHRISTMAS_CALENDAR[7].discordId}?size=128`,
    `https://avatar.test/${CHRISTMAS_CALENDAR[7].additionalHonorees[0].discordId}?size=128`,
  ])
})

test('keeps the other avatar when one shared honoree cannot be fetched', async () => {
  const oliId = CHRISTMAS_CALENDAR[7].additionalHonorees[0].discordId
  const avatars = await resolveCalendarAvatars({
    users: {
      fetch: async (discordId) => {
        if (discordId === oliId) throw new Error('Unavailable')
        return { displayAvatarURL: () => `https://avatar.test/${discordId}` }
      },
    },
  })

  assert.deepEqual(avatars[8], [`https://avatar.test/${CHRISTMAS_CALENDAR[7].discordId}`, null])
})
