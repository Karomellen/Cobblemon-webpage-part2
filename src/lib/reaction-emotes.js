export const EMOTES = [
  { id: 'cat_good_job', label: 'Good job', src: '/emojigg-emojis/115928-catgoodjob.png' },
  { id: 'smush_aww', label: 'Aww', src: '/emojigg-emojis/144119-smush-aww.gif' },
  { id: 'cat_noted', label: 'Noted', src: '/emojigg-emojis/226280-catnoted.png' },
  { id: 'miku', label: 'Miku', src: '/emojigg-emojis/231911-miku.gif' },
  { id: 'yippee', label: 'Yippee', src: '/emojigg-emojis/276933-yippeee.png' },
  { id: 'just_fah', label: 'Fah', src: '/emojigg-emojis/384535-justfah.gif' },
  { id: 'awww', label: 'Awww', src: '/emojigg-emojis/429916-awww.png' },
  { id: 'crying_cat', label: 'Crying cat', src: '/emojigg-emojis/445294-cryingcatcrying.gif' },
  { id: 'talk_to_me', label: 'Talk to me', src: '/emojigg-emojis/471399-talktomedoja.gif' },
  { id: 'cat', label: 'Cat', src: '/emojigg-emojis/471608-cat.png' },
  { id: 'cutie_cat', label: 'Cutie cat', src: '/emojigg-emojis/477891-cutiecatto.png' },
  { id: 'peepo_love', label: 'Peepo love', src: '/emojigg-emojis/4936-peepolove.png' },
  { id: 'psycho', label: 'Psycho', src: '/emojigg-emojis/505408-psycho.gif' },
  { id: 'sad_guy', label: 'Sad guy', src: '/emojigg-emojis/526700-sadguy.png' },
  { id: 'pikachu_serve', label: 'Pikachu', src: '/emojigg-emojis/556632-pikachuserve.png' },
  { id: 'take_my_love', label: 'Take my love', src: '/emojigg-emojis/7816-take-my-love.png' },
  { id: 'paws_at_you', label: 'Paws at you', src: '/emojigg-emojis/805660-pawsatyou.png' },
  { id: 'going_crazy', label: 'Going crazy', src: '/emojigg-emojis/951062-goingcrazy.gif' },
  { id: 'sparkles', emoji: '✨', label: 'Sparkles' },
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'hundred', emoji: '💯', label: '100' },
  { id: 'pleading', emoji: '🥹', label: 'Pleading face' },
  { id: 'laugh', emoji: '😂', label: 'Laugh' },
  { id: 'sad', emoji: '😢', label: 'Sad' },
]

export function usedReactionEmotes(reactions) {
  const used = new Set(reactions.map(({ type }) => type))
  const knownIds = new Set(EMOTES.map(({ id }) => id))
  const retired = [...used].filter((id) => !knownIds.has(id))
    .map((id) => ({ id, label: id, emoji: '❔' }))
  return [...EMOTES.filter(({ id }) => used.has(id)), ...retired]
}

export function mostUsedReactionEmotes(reactions) {
  const counts = new Map()
  reactions.forEach(({ type }) => counts.set(type, (counts.get(type) || 0) + 1))
  return usedReactionEmotes(reactions).sort((a, b) => counts.get(b.id) - counts.get(a.id))
}

export function calendarReactionEmotes(reactions, expanded) {
  const emotes = usedReactionEmotes(reactions)
  if (emotes.length <= 12) return { visible: emotes, hiddenCount: 0 }

  const sorted = mostUsedReactionEmotes(reactions)
  return {
    visible: expanded ? sorted : sorted.slice(0, 11),
    hiddenCount: expanded ? 0 : sorted.length - 11,
  }
}
