import { constantTimeStringEqual, createAdminCookie, createAdminToken, isSameOriginRequest, isSecureRequest } from './lib/admin-auth.js'
import { jsonResponse, parseJsonBody } from './lib/http.js'

const FAILED_LOGIN_DELAY_MS = 750

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' })
  if (!isSameOriginRequest(event)) return jsonResponse(403, { error: 'Request origin is not allowed.' })

  const password = process.env.ADMIN_PASSWORD
  const sessionSecret = process.env.ADMIN_SESSION_SECRET
  if (!password || !sessionSecret) {
    console.error('Admin login is unavailable because its environment variables are not configured.')
    return jsonResponse(503, { error: 'Admin login is not configured.' })
  }

  const parsed = parseJsonBody(event)
  const suppliedPassword = parsed.ok ? parsed.value?.password : undefined
  if (!constantTimeStringEqual(suppliedPassword, password)) {
    await delay(FAILED_LOGIN_DELAY_MS)
    return jsonResponse(401, { error: 'Incorrect password.' })
  }

  const token = createAdminToken(sessionSecret)
  return jsonResponse(200, { authenticated: true }, {
    'Set-Cookie': createAdminCookie(token, isSecureRequest(event)),
  })
}
