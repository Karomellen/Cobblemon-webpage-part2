import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Partials,
} from 'discord.js'
import { CHRISTMAS_CALENDAR } from '../src/data/christmasCalendar.js'
import { formatArchiveDate, getImageFormat, isAllowedImageSize } from './archive-utils.js'

const BUCKET = 'archive-images'
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const ARCHIVE_PAGE_SIZE = 12
const CALENDAR_AVATAR_CACHE_MS = 24 * 60 * 60 * 1000

function createStore() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured')
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })
}

export function registerArchiveRoute(app) {
  app.get('/api/archive/uploaders', async (_req, res) => {
    try {
      const { data, error } = await createStore()
        .from('archive_issues')
        .select('uploader_discord_id, uploader_username')
        .not('uploader_discord_id', 'is', null)
      if (error) throw error
      const uploaders = new Map()
      for (const row of data) {
        uploaders.set(row.uploader_discord_id, {
          id: row.uploader_discord_id,
          username: row.uploader_username || 'Discord user',
        })
      }
      res.json([...uploaders.values()].sort((a, b) => a.username.localeCompare(b.username)))
    } catch (error) {
      console.error('Could not load archive uploaders:', error.message)
      res.status(503).json({ error: 'Archive uploaders are unavailable' })
    }
  })

  app.get('/api/archive', async (req, res) => {
    const page = Number(req.query.page ?? 1)
    const sort = req.query.sort ?? 'newest'
    const uploaderId = req.query.uploader ?? ''
    const offset = (page - 1) * ARCHIVE_PAGE_SIZE
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(offset)) {
      return res.status(400).json({ error: 'Page must be a positive integer' })
    }
    if (sort !== 'newest' && sort !== 'oldest') {
      return res.status(400).json({ error: 'Sort must be newest or oldest' })
    }
    if (typeof uploaderId !== 'string' || (uploaderId && !/^\d+$/.test(uploaderId))) {
      return res.status(400).json({ error: 'Uploader must be a Discord user ID' })
    }

    try {
      let query = createStore()
        .from('archive_issues')
        .select('id, username, date, subtext, image_url, uploader_discord_id, uploader_username, uploader_avatar_url')
      if (uploaderId) query = query.eq('uploader_discord_id', uploaderId)

      const { data, error } = await query
        .order('date', { ascending: sort === 'oldest' })
        .order('created_at', { ascending: sort === 'oldest' })
        .range(offset, offset + ARCHIVE_PAGE_SIZE)
      if (error) throw error
      res.json({
        items: data.slice(0, ARCHIVE_PAGE_SIZE),
        hasMore: data.length > ARCHIVE_PAGE_SIZE,
      })
    } catch (error) {
      console.error('Could not load archive:', error.message)
      res.status(503).json({ error: 'Archive is unavailable' })
    }
  })
}

function registerCalendarAvatarRoute(app, bot) {
  let cachedAvatars = null
  let cachedAt = 0
  let pendingRequest

  app.get('/api/calendar/avatars', async (_req, res) => {
    if (cachedAvatars && Date.now() - cachedAt < CALENDAR_AVATAR_CACHE_MS) {
      return res.json(cachedAvatars)
    }

    try {
      if (!pendingRequest) {
        pendingRequest = resolveCalendarAvatars(bot)
          .then((avatars) => {
            cachedAvatars = avatars
            cachedAt = Date.now()
            return avatars
          })
          .finally(() => {
            pendingRequest = null
          })
      }

      const avatars = await pendingRequest
      res.set('Cache-Control', 'public, max-age=86400')
      res.json(avatars)
    } catch (error) {
      console.error('Could not load calendar avatars:', error.message)
      res.status(503).json({ error: 'Calendar avatars are unavailable' })
    }
  })
}

export async function resolveCalendarAvatars(bot) {
  const entries = await Promise.all(CHRISTMAS_CALENDAR.map(async ({ day, person, discordId, additionalHonorees = [] }) => {
    const honorees = [{ name: person, discordId }, ...additionalHonorees]
    const urls = await Promise.all(honorees.map(async (honoree) => {
      try {
        const user = await bot.users.fetch(honoree.discordId)
        return user.displayAvatarURL({ size: 128 })
      } catch (error) {
        console.error(`Could not fetch calendar avatar for ${honoree.name} (${honoree.discordId}):`, error.message)
        return null
      }
    }))
    if (!urls.some(Boolean)) return null
    return [day, honorees.length === 1 ? urls[0] : urls]
  }))
  const avatars = Object.fromEntries(entries.filter(Boolean))
  if (!Object.keys(avatars).length) throw new Error('No calendar avatars could be fetched')
  return avatars
}

async function removeArchivePost(store, messageId) {
  const { data, error } = await store
    .from('archive_issues')
    .select('storage_path')
    .eq('discord_message_id', messageId)
    .maybeSingle()
  if (error) throw error
  if (!data) return

  const { error: deleteError } = await store
    .from('archive_issues')
    .delete()
    .eq('discord_message_id', messageId)
  if (deleteError) throw deleteError

  const { error: storageError } = await store.storage.from(BUCKET).remove([data.storage_path])
  if (storageError) throw storageError
}

async function fetchImage(attachment) {
  if (!ALLOWED_IMAGE_TYPES.has(attachment.contentType)) {
    throw new Error('Use a PNG, JPEG, or WebP image.')
  }
  if (!isAllowedImageSize(attachment.size)) {
    throw new Error('The image must be 8 MB or smaller; under 1 MB is recommended.')
  }

  const response = await fetch(attachment.url, { signal: AbortSignal.timeout(15_000) })
  if (!response.ok) throw new Error(`Discord image download failed (${response.status}).`)

  const bytes = Buffer.from(await response.arrayBuffer())
  if (!isAllowedImageSize(bytes.length)) {
    throw new Error('The image must be 8 MB or smaller; under 1 MB is recommended.')
  }

  const format = getImageFormat(bytes)
  if (!format || format.contentType !== attachment.contentType) {
    throw new Error('The attachment must be a valid PNG, JPEG, or WebP image.')
  }
  return { bytes, format }
}

export async function startArchiveBot(app) {
  const token = process.env.DISCORD_BOT_TOKEN
  if (!token) {
    console.info('Discord archive bot disabled: DISCORD_BOT_TOKEN is not set')
    return
  }

  const {
    DISCORD_GUILD_ID,
    ARCHIVE_CHANNEL_ID,
    ARCHIVE_ROLE_ID,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  } = process.env
  const missing = Object.entries({
    DISCORD_GUILD_ID,
    ARCHIVE_CHANNEL_ID,
    ARCHIVE_ROLE_ID,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name)
  if (missing.length) throw new Error(`Missing archive bot settings: ${missing.join(', ')}`)

  const store = createStore()
  const bot = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
    partials: [Partials.Channel, Partials.Message],
  })
  registerCalendarAvatarRoute(app, bot)

  bot.once(Events.ClientReady, (client) => {
    console.info(`Archive bot ready as ${client.user.tag}`)
  })

  bot.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== 'archive') return

    await interaction.deferReply({ ephemeral: true })
    try {
      if (interaction.guildId !== DISCORD_GUILD_ID) {
        throw new Error('This command is not enabled in this server.')
      }
      if (interaction.channelId !== ARCHIVE_CHANNEL_ID) {
        throw new Error('Use this command in the archive channel.')
      }

      const member = await interaction.guild.members.fetch(interaction.user.id)
      if (!member.roles.cache.has(ARCHIVE_ROLE_ID)) {
        throw new Error('You need the Cobblemon role to upload archive entries.')
      }

      const username = member.displayName
      const date = interaction.createdAt.toISOString().slice(0, 10)
      const subtext = interaction.options.getString('subtext', true).trim()
      const attachment = interaction.options.getAttachment('image', true)
      if (!username || username.length > 50) throw new Error('Username must be 1-50 characters.')
      if (!subtext || subtext.length > 500) throw new Error('Subtext must be 1–500 characters.')

      const { bytes, format } = await fetchImage(attachment)
      const id = randomUUID()
      const storagePath = `${id}.${format.extension}`
      const { error: uploadError } = await store.storage
        .from(BUCKET)
        .upload(storagePath, bytes, { contentType: format.contentType, upsert: false })
      if (uploadError) throw uploadError

      let post
      try {
        const imageUrl = store.storage.from(BUCKET).getPublicUrl(storagePath).data.publicUrl
        post = await interaction.channel.send({
          embeds: [
            new EmbedBuilder()
              .setTitle(username)
              .setDescription(subtext)
              .setImage(imageUrl)
              .setFooter({ text: formatArchiveDate(date) }),
          ],
        })

        const { error: insertError } = await store.from('archive_issues').insert({
          id,
          username,
          date,
          subtext,
          image_url: imageUrl,
          uploader_discord_id: interaction.user.id,
          uploader_username: member.displayName,
          uploader_avatar_url: member.displayAvatarURL({ size: 64 }),
          storage_path: storagePath,
          discord_message_id: post.id,
        })
        if (insertError) throw insertError
      } catch (error) {
        if (post) await post.delete().catch((cleanupError) => console.error('Could not remove failed archive post:', cleanupError.message))
        const { error: cleanupError } = await store.storage.from(BUCKET).remove([storagePath])
        if (cleanupError) console.error('Could not remove failed archive image:', cleanupError.message)
        throw error
      }

      await interaction.editReply('Archive entry uploaded.')
    } catch (error) {
      console.error('Archive upload failed:', error.message)
      await interaction.editReply(error.message || 'Archive upload failed. Please try again.')
    }
  })

  bot.on(Events.MessageDelete, async (message) => {
    if (message.channelId !== ARCHIVE_CHANNEL_ID) return
    try {
      await removeArchivePost(store, message.id)
    } catch (error) {
      console.error(`Could not remove deleted archive post ${message.id}:`, error.message)
    }
  })

  bot.on(Events.MessageBulkDelete, (messages) => {
    for (const message of messages.values()) {
      if (message.channelId !== ARCHIVE_CHANNEL_ID) continue
      removeArchivePost(store, message.id).catch((error) => {
        console.error(`Could not remove deleted archive post ${message.id}:`, error.message)
      })
    }
  })

  await bot.login(token)
}
