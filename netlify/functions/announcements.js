import { createClient } from '@supabase/supabase-js'
import { isAdminRequest, isSameOriginRequest } from './lib/admin-auth.js'
import { jsonResponse, parseJsonBody } from './lib/http.js'
import { validateAnnouncement } from './lib/announcement-validation.js'
import {
  addAnnouncementDownloadUrl,
  createAnnouncementDownloadUpload,
  isValidAnnouncementDownloadPath,
  removeAnnouncementDownload,
  validateAnnouncementDownloadUpload,
} from './lib/announcement-downloads.js'
import { sendAnnouncementNotification } from './lib/discord-announcements.js'

const ANNOUNCEMENT_COLUMNS = 'id, category, title, body, signature, created_at, download_path, download_filename'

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
      const store = createStore()
      const { data, error } = await store
        .from('announcements')
        .select(ANNOUNCEMENT_COLUMNS)
        .order('created_at', { ascending: false })
      if (error) throw error
      return jsonResponse(200, data.map((announcement) => addAnnouncementDownloadUrl(store, announcement)))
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

  const action = event.queryStringParameters?.action
  if (event.httpMethod === 'POST' && action === 'upload-url') {
    const parsed = parseJsonBody(event)
    if (!parsed.ok) return jsonResponse(400, { error: 'Request body must be valid JSON.' })
    const { error: validationError } = validateAnnouncementDownloadUpload(parsed.value)
    if (validationError) return jsonResponse(400, { error: validationError })

    try {
      return jsonResponse(200, await createAnnouncementDownloadUpload(createStore()))
    } catch (error) {
      console.error('Could not create announcement ZIP upload URL:', error.message)
      return jsonResponse(503, { error: 'ZIP upload could not be started.' })
    }
  }

  if (event.httpMethod === 'POST' && action === 'discard-upload') {
    const parsed = parseJsonBody(event)
    if (!parsed.ok) return jsonResponse(400, { error: 'Request body must be valid JSON.' })
    const { path } = parsed.value ?? {}
    if (!isValidAnnouncementDownloadPath(path)) {
      return jsonResponse(400, { error: 'A valid ZIP upload path is required.' })
    }

    try {
      await removeAnnouncementDownload(createStore(), path)
      return jsonResponse(200, { discarded: true })
    } catch (error) {
      console.error('Could not discard announcement ZIP upload:', error.message)
      return jsonResponse(503, { error: 'ZIP upload could not be discarded.' })
    }
  }

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters?.id
    if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
      return jsonResponse(400, { error: 'A valid announcement ID is required.' })
    }

    try {
      const store = createStore()
      const { data, error } = await store
        .from('announcements')
        .delete()
        .eq('id', id)
        .select('id, download_path')
        .maybeSingle()
      if (error) throw error
      if (!data) return jsonResponse(404, { error: 'Announcement was not found.' })
      if (data.download_path) {
        try {
          await removeAnnouncementDownload(store, data.download_path)
        } catch (cleanupError) {
          console.error('Announcement was deleted, but its ZIP could not be removed:', cleanupError.message)
        }
      }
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
      const store = createStore()
      let previousDownloadPath = null
      if (Object.hasOwn(announcement, 'download_path')) {
        const { data: existing, error: lookupError } = await store
          .from('announcements')
          .select('download_path')
          .eq('id', id)
          .maybeSingle()
        if (lookupError) throw lookupError
        if (!existing) return jsonResponse(404, { error: 'Announcement was not found.' })
        previousDownloadPath = existing.download_path
      }

      const { data, error } = await store
        .from('announcements')
        .update(announcement)
        .eq('id', id)
        .select(ANNOUNCEMENT_COLUMNS)
        .maybeSingle()
      if (error) throw error
      if (!data) return jsonResponse(404, { error: 'Announcement was not found.' })
      if (previousDownloadPath && previousDownloadPath !== data.download_path) {
        try {
          await removeAnnouncementDownload(store, previousDownloadPath)
        } catch (cleanupError) {
          console.error('Announcement was updated, but its previous ZIP could not be removed:', cleanupError.message)
        }
      }
      return jsonResponse(200, addAnnouncementDownloadUrl(store, data))
    } catch (error) {
      console.error('Could not update announcement:', error.message)
      return jsonResponse(503, { error: 'Announcement could not be updated.' })
    }
  }

  try {
    const store = createStore()
    const { data, error } = await store
      .from('announcements')
      .insert(announcement)
      .select(ANNOUNCEMENT_COLUMNS)
      .single()
    if (error) throw error
    try {
      await sendAnnouncementNotification(data, new URL('/announcements', event.rawUrl).toString())
    } catch (notificationError) {
      console.error('Announcement was saved, but its Discord notification could not be sent:', notificationError.message)
    }
    return jsonResponse(201, addAnnouncementDownloadUrl(store, data))
  } catch (error) {
    console.error('Could not create announcement:', error.message)
    return jsonResponse(503, { error: 'Announcement could not be saved.' })
  }
}
