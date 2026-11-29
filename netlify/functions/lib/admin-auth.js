import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_COOKIE_NAME = 'cobblemon_admin'
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60

export function createAdminToken(secret, now = Date.now()) {
  const issuedAt = Math.floor(now / 1000)
  const payload = Buffer.from(JSON.stringify({
    role: 'admin',
    iat: issuedAt,
    exp: issuedAt + ADMIN_SESSION_TTL_SECONDS,
  })).toString('base64url')
  const signature = createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function verifyAdminToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || typeof secret !== 'string' || !secret) return false
  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra !== undefined) return false

  const expected = createHmac('sha256', secret).update(payload).digest()
  let actual
  try {
    actual = Buffer.from(signature, 'base64url')
  } catch {
    return false
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    const nowSeconds = Math.floor(now / 1000)
    return claims.role === 'admin'
      && Number.isInteger(claims.iat)
      && Number.isInteger(claims.exp)
      && claims.iat <= nowSeconds
      && claims.exp > nowSeconds
      && claims.exp - claims.iat === ADMIN_SESSION_TTL_SECONDS
  } catch {
    return false
  }
}

export function readCookie(headers, name = ADMIN_COOKIE_NAME) {
  const cookieHeader = headers?.cookie ?? headers?.Cookie
  if (typeof cookieHeader !== 'string') return ''

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=')
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue
    return part.slice(separator + 1).trim()
  }
  return ''
}

export function isAdminRequest(event) {
  const secret = process.env.ADMIN_SESSION_SECRET
  return Boolean(secret && verifyAdminToken(readCookie(event.headers), secret))
}

export function isSameOriginRequest(event) {
  const headers = event.headers ?? {}
  const origin = headers.origin ?? headers.Origin
  if (typeof origin !== 'string') return false

  let requestOrigin
  try {
    requestOrigin = new URL(origin).origin
  } catch {
    return false
  }

  const allowedOrigins = new Set()
  for (const value of [event.rawUrl, process.env.DEPLOY_PRIME_URL, process.env.URL]) {
    if (!value) continue
    try {
      allowedOrigins.add(new URL(value).origin)
    } catch {
      continue
    }
  }

  const host = headers['x-forwarded-host'] ?? headers.host
  const protocol = headers['x-forwarded-proto']?.split(',')[0]?.trim()
    ?? (String(host).startsWith('localhost') ? 'http' : 'https')
  if (host) allowedOrigins.add(`${protocol}://${String(host).split(',')[0].trim()}`)

  return allowedOrigins.has(requestOrigin)
}

export function createAdminCookie(token, secure = true) {
  return `${ADMIN_COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${ADMIN_SESSION_TTL_SECONDS}${secure ? '; Secure' : ''}`
}

export function clearAdminCookie(secure = true) {
  return `${ADMIN_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure ? '; Secure' : ''}`
}

export function isSecureRequest(event) {
  try {
    return new URL(event.rawUrl).protocol === 'https:'
  } catch {
    return process.env.CONTEXT !== 'dev'
  }
}

export function constantTimeStringEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}
