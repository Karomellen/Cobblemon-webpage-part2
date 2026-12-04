import test from 'node:test'
import assert from 'node:assert/strict'
import { EMOTES, usedReactionEmotes } from '../src/lib/reaction-emotes.js'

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
