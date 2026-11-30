const DISCORD_API = 'https://discord.com/api/v10'
const MAX_EMBED_DESCRIPTION_LENGTH = 4096

export async function sendAnnouncementNotification(announcement, announcementUrl) {
  const { DISCORD_BOT_TOKEN, DISCORD_ANNOUNCEMENT_CHANNEL_ID } = process.env
  if (!DISCORD_BOT_TOKEN || !DISCORD_ANNOUNCEMENT_CHANNEL_ID) {
    throw new Error('DISCORD_BOT_TOKEN and DISCORD_ANNOUNCEMENT_CHANNEL_ID must be configured.')
  }

  const response = await fetch(
    `${DISCORD_API}/channels/${DISCORD_ANNOUNCEMENT_CHANNEL_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        embeds: [{
          title: announcement.title,
          url: announcementUrl,
          description: announcement.body.slice(0, MAX_EMBED_DESCRIPTION_LENGTH),
          color: 0xf2c94c,
          fields: [{ name: 'Category', value: announcement.category, inline: true }],
          footer: { text: announcement.signature },
        }],
        allowed_mentions: { parse: [] },
      }),
    },
  )

  if (!response.ok) {
    throw new Error(`Discord API returned ${response.status}: ${await response.text()}`)
  }
}
