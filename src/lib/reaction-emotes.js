export const EMOTES = [
  { id: 'cat_good_job', label: 'Good job', src: '/emojigg-emojis/115928-catgoodjob.png' },
  { id: 'smush_aww', label: 'Aww', src: '/emojigg-emojis/144119-smush-aww.gif' },
  { id: 'cat_noted', label: 'Noted', src: '/emojigg-emojis/226280-catnoted.png' },
  { id: 'yippee', label: 'Yippee', src: '/emojigg-emojis/276933-yippeee.png' },
  { id: 'awww', label: 'Awww', src: '/emojigg-emojis/429916-awww.png' },
  { id: 'crying_cat', label: 'Crying cat', src: '/emojigg-emojis/445294-cryingcatcrying.gif' },
  { id: 'cat', label: 'Cat', src: '/emojigg-emojis/471608-cat.png' },
  { id: 'cutie_cat', label: 'Cutie cat', src: '/emojigg-emojis/477891-cutiecatto.png' },
  { id: 'peepo_love', label: 'Peepo love', src: '/emojigg-emojis/4936-peepolove.png' },
  { id: 'pikachu_serve', label: 'Pikachu', src: '/emojigg-emojis/556632-pikachuserve.png' },
  { id: 'take_my_love', label: 'Take my love', src: '/emojigg-emojis/7816-take-my-love.png' },
  { id: 'paws_at_you', label: 'Paws at you', src: '/emojigg-emojis/805660-pawsatyou.png' },
]

const LEGACY_EMOTES = [
  { id: 'sparkles', emoji: '✨', label: 'Sparkles' },
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'hundred', emoji: '💯', label: '100' },
  { id: 'pleading', emoji: '🥹', label: 'Pleading face' },
  { id: 'laugh', emoji: '😂', label: 'Laugh' },
  { id: 'sad', emoji: '😢', label: 'Sad' },
]

export function usedReactionEmotes(reactions) {
  const used = new Set(reactions.map(({ type }) => type))
  const known = [...EMOTES, ...LEGACY_EMOTES]
  const knownIds = new Set(known.map(({ id }) => id))
  const retired = [...used].filter((id) => !knownIds.has(id))
    .map((id) => ({ id, label: id, emoji: '❔' }))
  return [...known.filter(({ id }) => used.has(id)), ...retired]
}
