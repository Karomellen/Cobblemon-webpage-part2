import test from 'node:test'
import assert from 'node:assert/strict'
import { sendAnnouncementNotification } from '../netlify/functions/lib/discord-announcements.js'

function setEnvironment(values) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]))
  Object.assign(process.env, values)
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('new announcement notification posts an embed without allowing mentions', async () => {
  const restoreEnvironment = setEnvironment({
    DISCORD_BOT_TOKEN: 'test-token',
    DISCORD_ANNOUNCEMENT_CHANNEL_ID: '123456789012345678',
  })
  const originalFetch = globalThis.fetch
  let request
  globalThis.fetch = async (url, options) => {
    request = { url, options }
    return { ok: true }
  }

  try {
    await sendAnnouncementNotification({
      category: 'Events',
      title: 'Opening day',
      body: 'See you there @everyone',
      signature: '- Admin',
    }, 'https://cobblemon.example/announcements')
  } finally {
    globalThis.fetch = originalFetch
    restoreEnvironment()
  }

  assert.equal(
    request.url,
    'https://discord.com/api/v10/channels/123456789012345678/messages',
  )
  assert.equal(request.options.headers.Authorization, 'Bot test-token')
  assert.deepEqual(JSON.parse(request.options.body), {
    embeds: [{
      title: 'Opening day',
      url: 'https://cobblemon.example/announcements',
      description: 'See you there @everyone',
      color: 0xf2c94c,
      fields: [{ name: 'Category', value: 'Events', inline: true }],
      footer: { text: '- Admin' },
    }],
    allowed_mentions: { parse: [] },
  })
})

test('announcement notification reports missing Discord configuration', async () => {
  const restoreEnvironment = setEnvironment({
    DISCORD_BOT_TOKEN: '',
    DISCORD_ANNOUNCEMENT_CHANNEL_ID: '',
  })
  try {
    await assert.rejects(
      sendAnnouncementNotification({}, 'https://cobblemon.example/announcements'),
      /DISCORD_BOT_TOKEN and DISCORD_ANNOUNCEMENT_CHANNEL_ID must be configured/,
    )
  } finally {
    restoreEnvironment()
  }
})

test('announcement notification reports Discord API failures', async () => {
  const restoreEnvironment = setEnvironment({
    DISCORD_BOT_TOKEN: 'test-token',
    DISCORD_ANNOUNCEMENT_CHANNEL_ID: '123456789012345678',
  })
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: false,
    status: 403,
    text: async () => 'Missing Permissions',
  })

  try {
    await assert.rejects(
      sendAnnouncementNotification({
        title: 'Opening day',
        body: 'See you there',
        category: 'Events',
        signature: '- Admin',
      }, 'https://cobblemon.example/announcements'),
      /Discord API returned 403: Missing Permissions/,
    )
  } finally {
    globalThis.fetch = originalFetch
    restoreEnvironment()
  }
})
