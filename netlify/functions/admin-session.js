import { isAdminRequest } from './lib/admin-auth.js'
import { jsonResponse } from './lib/http.js'

export async function handler(event) {
  if (event.httpMethod !== 'GET') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET' })
  return jsonResponse(200, { isAdmin: isAdminRequest(event) })
}
