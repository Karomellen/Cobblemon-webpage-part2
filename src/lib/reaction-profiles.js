import { supabase } from './supabase.js'

export function getDiscordDisplayName(user) {
  return user?.user_metadata?.global_name
    || user?.user_metadata?.full_name
    || user?.user_metadata?.name
    || 'Discord user'
}

export async function addDiscordNamesToReactions(reactions) {
  if (!reactions.length) return reactions
  if (!supabase) throw new Error('Supabase is not configured.')

  const userIds = [...new Set(reactions.map(({ user_id }) => user_id))]
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, discord_name')
    .in('user_id', userIds)
  if (error) throw error
  if (!Array.isArray(data)) throw new Error('Reaction profile response is invalid.')

  const namesByUserId = new Map(data.map(({ user_id, discord_name }) => [user_id, discord_name]))
  return reactions.map((reaction) => ({
    ...reaction,
    discord_name: namesByUserId.get(reaction.user_id) || 'Discord user',
  }))
}
