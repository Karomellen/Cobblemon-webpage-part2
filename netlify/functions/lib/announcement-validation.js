export const ANNOUNCEMENT_CATEGORIES = [
  'Modpack changes',
  'Events',
  'Nice to know',
]

export const MAX_ANNOUNCEMENT_WORDS = 500
export const MAX_ANNOUNCEMENT_TITLE_LENGTH = 80
export const MAX_ANNOUNCEMENT_SIGNATURE_LENGTH = 40

function characterLength(value) {
  return Array.from(value).length
}

export function countWords(value) {
  const trimmed = value.trim()
  return trimmed ? trimmed.split(/\s+/u).length : 0
}

export function validateAnnouncement(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Announcement must be an object.' }
  }
  if (Object.keys(value).some((key) => !['category', 'title', 'text', 'signature'].includes(key))) {
    return { error: 'Announcement contains an unsupported field.' }
  }

  const { category } = value
  if (!ANNOUNCEMENT_CATEGORIES.includes(category)) {
    return { error: 'Choose a valid announcement category.' }
  }

  if (typeof value.title !== 'string') return { error: 'Title is required.' }
  const title = value.title.trim()
  if (!title) return { error: 'Title is required.' }
  if (characterLength(title) > MAX_ANNOUNCEMENT_TITLE_LENGTH) {
    return { error: 'Title must be 80 characters or fewer.' }
  }

  if (typeof value.text !== 'string') return { error: 'Text is required.' }
  const text = value.text.trim()
  if (!text) return { error: 'Text is required.' }
  if (countWords(text) > MAX_ANNOUNCEMENT_WORDS) {
    return { error: 'Text must be 500 words or fewer.' }
  }

  if (typeof value.signature !== 'string') return { error: 'Signature is required.' }
  const signature = value.signature.trim()
  if (!signature) return { error: 'Signature is required.' }
  if (characterLength(signature) > MAX_ANNOUNCEMENT_SIGNATURE_LENGTH) {
    return { error: 'Signature must be 40 characters or fewer.' }
  }

  return {
    announcement: {
      category,
      title,
      body: text,
      signature,
    },
  }
}
