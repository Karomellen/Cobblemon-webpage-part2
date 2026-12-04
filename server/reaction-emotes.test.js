import test from 'node:test'
import assert from 'node:assert/strict'
import { EMOTES, calendarReactionEmotes, mostUsedReactionEmotes, usedReactionEmotes } from '../src/lib/reaction-emotes.js'

test('used emotes retain legacy and retired reactions without duplicating chips', () => {
  const reactions = [
    { type: 'heart' },
    { type: EMOTES[0].id },
    { type: 'heart' },
    { type: 'retired_emote' },
  ]
  const used = usedReactionEmotes(reactions)
  assert.deepEqual(used.map(({ id }) => id), [EMOTES[0].id, 'heart', 'retired_emote'])
  assert.equal(used[1].emoji, '❤️')
  assert.equal(used[2].label, 'retired_emote')
  assert.deepEqual(usedReactionEmotes([]), [])
})

test('most used reactions sort by count with stable ties, including older reactions', () => {
  const reactions = [
    { type: 'heart' }, { type: EMOTES[0].id }, { type: 'sad' }, { type: 'sad' },
    { type: EMOTES[0].id }, { type: 'retired_emote' }, { type: 'sad' },
  ]
  assert.deepEqual(mostUsedReactionEmotes(reactions).map(({ id }) => id),
    ['sad', EMOTES[0].id, 'heart', 'retired_emote'])
})

test('calendar reactions show the 11 most used only when there are more than 12 types', () => {
  const reactions = EMOTES.slice(0, 13).map(({ id }) => ({ type: id }))
  reactions.push({ type: EMOTES[12].id })
  const collapsed = calendarReactionEmotes(reactions, false)
  assert.equal(collapsed.visible.length, 11)
  assert.equal(collapsed.visible[0].id, EMOTES[12].id)
  assert.equal(collapsed.hiddenCount, 2)
  assert.equal(calendarReactionEmotes(reactions, true).visible.length, 13)
  assert.equal(calendarReactionEmotes(reactions.slice(0, 12), false).visible.length, 12)
  assert.equal(calendarReactionEmotes(reactions.slice(0, 12), false).hiddenCount, 0)
})
