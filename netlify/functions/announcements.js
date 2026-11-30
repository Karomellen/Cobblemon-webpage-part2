import { createClient } from '@supabase/supabase-js'
import { isAdminRequest, isSameOriginRequest } from './lib/admin-auth.js'
import { jsonResponse, parseJsonBody } from './lib/http.js'
import { validateAnnouncement } from './lib/announcement-validation.js'
import { sendAnnouncementNotification } from './lib/discord-announcements.js'

function createStore() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.')
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })
}

export async function handler(event) {
  if (event.httpMethod === 'GET') {
    try {
      const { data, error } = await createStore()
        .from('announcements')
        .select('id, category, title, body, signature, created_at')
        .order('created_at', { ascending: false })
      if (error) throw error
      return jsonResponse(200, data)
    } catch (error) {
      console.error('Could not load announcements:', error.message)
      return jsonResponse(503, { error: 'Announcements are unavailable.' })
    }
  }

  if (!['POST', 'PUT', 'DELETE'].includes(event.httpMethod)) {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET, POST, PUT, DELETE' })
  }
  if (!isSameOriginRequest(event)) return jsonResponse(403, { error: 'Request origin is not allowed.' })
  if (!isAdminRequest(event)) return jsonResponse(401, { error: 'Admin login is required.' })

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters?.id
    if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
      return jsonResponse(400, { error: 'A valid announcement ID is required.' })
    }

    try {
      const { data, error } = await createStore()
        .from('announcements')
        .delete()
        .eq('id', id)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) return jsonResponse(404, { error: 'Announcement was not found.' })
      return jsonResponse(200, { deleted: true })
    } catch (error) {
      console.error('Could not delete announcement:', error.message)
      return jsonResponse(503, { error: 'Announcement could not be deleted.' })
    }
  }

  const id = event.queryStringParameters?.id
  if (event.httpMethod === 'PUT' && (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))) {
    return jsonResponse(400, { error: 'A valid announcement ID is required.' })
  }

  const parsed = parseJsonBody(event)
  if (!parsed.ok) return jsonResponse(400, { error: 'Request body must be valid JSON.' })

  const { announcement, error: validationError } = validateAnnouncement(parsed.value)
  if (validationError) return jsonResponse(400, { error: validationError })

  if (event.httpMethod === 'PUT') {
    try {
      const { data, error } = await createStore()
        .from('announcements')
        .update(announcement)
        .eq('id', id)
        .select('id, category, title, body, signature, created_at')
        .maybeSingle()
      if (error) throw error
      if (!data) return jsonResponse(404, { error: 'Announcement was not found.' })
      return jsonResponse(200, data)
    } catch (error) {
      console.error('Could not update announcement:', error.message)
      return jsonResponse(503, { error: 'Announcement could not be updated.' })
    }
  }

  try {
    const { data, error } = await createStore()
      .from('announcements')
      .insert(announcement)
      .select('id, category, title, body, signature, created_at')
      .single()
    if (error) throw error
    try {
      await sendAnnouncementNotification(data, new URL('/announcements', event.rawUrl).toString())
    } catch (notificationError) {
      console.error('Announcement was saved, but its Discord notification could not be sent:', notificationError.message)
    }
    return jsonResponse(201, data)
  } catch (error) {
    console.error('Could not create announcement:', error.message)
    return jsonResponse(503, { error: 'Announcement could not be saved.' })
  }
}
