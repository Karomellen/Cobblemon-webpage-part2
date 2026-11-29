import { createClient } from '@supabase/supabase-js'
import { isAdminRequest, isSameOriginRequest } from './lib/admin-auth.js'
import { jsonResponse, parseJsonBody } from './lib/http.js'
import { validateAnnouncement } from './lib/announcement-validation.js'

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

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET, POST' })
  }
  if (!isSameOriginRequest(event)) return jsonResponse(403, { error: 'Request origin is not allowed.' })
  if (!isAdminRequest(event)) return jsonResponse(401, { error: 'Admin login is required.' })

  const parsed = parseJsonBody(event)
  if (!parsed.ok) return jsonResponse(400, { error: 'Request body must be valid JSON.' })

  const { announcement, error: validationError } = validateAnnouncement(parsed.value)
  if (validationError) return jsonResponse(400, { error: validationError })

  try {
    const { data, error } = await createStore()
      .from('announcements')
      .insert(announcement)
      .select('id, category, title, body, signature, created_at')
      .single()
    if (error) throw error
    return jsonResponse(201, data)
  } catch (error) {
    console.error('Could not create announcement:', error.message)
    return jsonResponse(503, { error: 'Announcement could not be saved.' })
  }
}
