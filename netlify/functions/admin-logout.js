import { clearAdminCookie, isSameOriginRequest, isSecureRequest } from './lib/admin-auth.js'
import { jsonResponse } from './lib/http.js'

export async function handler(event) {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' })
  if (!isSameOriginRequest(event)) return jsonResponse(403, { error: 'Request origin is not allowed.' })
  return jsonResponse(200, { authenticated: false }, {
    'Set-Cookie': clearAdminCookie(isSecureRequest(event)),
  })
}
