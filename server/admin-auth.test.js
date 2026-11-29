import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ADMIN_SESSION_TTL_SECONDS,
  createAdminToken,
  isAdminRequest,
  readCookie,
  verifyAdminToken,
} from '../netlify/functions/lib/admin-auth.js'
import { validateAnnouncement } from '../netlify/functions/lib/announcement-validation.js'
import { handler as announcementsHandler } from '../netlify/functions/announcements.js'
import { handler as loginHandler } from '../netlify/functions/admin-login.js'
import { handler as sessionHandler } from '../netlify/functions/admin-session.js'

function setEnvironment(values) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]))
  Object.assign(process.env, values)
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('admin session tokens are signed and expire after twelve hours', () => {
  const now = Date.UTC(2026, 10, 29)
  const token = createAdminToken('test-session-secret', now)

  assert.equal(verifyAdminToken(token, 'test-session-secret', now), true)
  assert.equal(
    verifyAdminToken(token, 'test-session-secret', now + ADMIN_SESSION_TTL_SECONDS * 1000),
    false,
  )
  assert.equal(verifyAdminToken(token, 'different-secret', now), false)
  assert.equal(verifyAdminToken(`${token.slice(0, -1)}x`, 'test-session-secret', now), false)
})

test('admin cookie lookup reads the named token from a cookie header', () => {
  assert.equal(readCookie({ cookie: 'theme=dark; cobblemon_admin=abc.def' }), 'abc.def')
  assert.equal(readCookie({ cookie: 'theme=dark' }), '')
})

test('announcement validation enforces categories and field limits', () => {
  const valid = validateAnnouncement({
    category: 'Events',
    title: '  Opening day  ',
    text: 'First line\nSecond line',
    signature: '  - Booskie ',
  })
  assert.deepEqual(valid.announcement, {
    category: 'Events',
    title: 'Opening day',
    body: 'First line\nSecond line',
    signature: '- Booskie',
  })

  assert.match(validateAnnouncement({
    category: 'Other',
    title: 'Title',
    text: 'Text',
    signature: 'Signature',
  }).error, /category/)
  assert.match(validateAnnouncement({
    category: 'Events',
    title: 'T'.repeat(81),
    text: 'Text',
    signature: 'Signature',
  }).error, /80 characters/)
  assert.match(validateAnnouncement({
    category: 'Events',
    title: 'Title',
    text: Array(502).fill('word').join(' '),
    signature: 'Signature',
  }).error, /500 words/)
  assert.match(validateAnnouncement({
    category: 'Events',
    title: 'Title',
    text: 'Text',
    signature: 'S'.repeat(41),
  }).error, /40 characters/)
  assert.match(validateAnnouncement({
    category: 'Events',
    title: 'Title',
    text: 'Text',
    signature: 'Signature',
    html: '<b>unsupported</b>',
  }).error, /unsupported field/)
})

test('announcement creation rejects requests without an admin session', async () => {
  const response = await announcementsHandler({
    httpMethod: 'POST',
    rawUrl: 'https://cobblemon.example/api/announcements',
    headers: {
      origin: 'https://cobblemon.example',
      host: 'cobblemon.example',
    },
    body: JSON.stringify({
      category: 'Events',
      title: 'Opening day',
      text: 'See you there',
      signature: '- Booskie',
    }),
  })

  assert.equal(response.statusCode, 401)
  assert.deepEqual(JSON.parse(response.body), { error: 'Admin login is required.' })
})

test('announcement deletion rejects requests without an admin session', async () => {
  const response = await announcementsHandler({
    httpMethod: 'DELETE',
    rawUrl: 'https://cobblemon.example/api/announcements?id=00000000-0000-0000-0000-000000000001',
    headers: {
      origin: 'https://cobblemon.example',
      host: 'cobblemon.example',
    },
    queryStringParameters: { id: '00000000-0000-0000-0000-000000000001' },
  })

  assert.equal(response.statusCode, 401)
  assert.deepEqual(JSON.parse(response.body), { error: 'Admin login is required.' })
})

test('announcement edits reject requests without an admin session', async () => {
  const response = await announcementsHandler({
    httpMethod: 'PUT',
    rawUrl: 'https://cobblemon.example/api/announcements?id=00000000-0000-0000-0000-000000000001',
    headers: {
      origin: 'https://cobblemon.example',
      host: 'cobblemon.example',
    },
    queryStringParameters: { id: '00000000-0000-0000-0000-000000000001' },
    body: JSON.stringify({
      category: 'Events',
      title: 'Edited title',
      text: 'Edited text',
      signature: '- Booskie',
    }),
  })

  assert.equal(response.statusCode, 401)
  assert.deepEqual(JSON.parse(response.body), { error: 'Admin login is required.' })
})

test('admin request requires a valid signed cookie', () => {
  const originalSecret = process.env.ADMIN_SESSION_SECRET
  process.env.ADMIN_SESSION_SECRET = 'test-session-secret'
  try {
    const token = createAdminToken(process.env.ADMIN_SESSION_SECRET)
    assert.equal(isAdminRequest({ headers: { cookie: `cobblemon_admin=${token}` } }), true)
    assert.equal(isAdminRequest({ headers: { cookie: 'cobblemon_admin=forged' } }), false)
  } finally {
    if (originalSecret === undefined) delete process.env.ADMIN_SESSION_SECRET
    else process.env.ADMIN_SESSION_SECRET = originalSecret
  }
})

test('successful login sets an HttpOnly cookie and exposes the session state', async () => {
  const restore = setEnvironment({
    ADMIN_PASSWORD: 'test-password',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  })
  try {
    const login = await loginHandler({
      httpMethod: 'POST',
      rawUrl: 'https://cobblemon.example/api/admin/login',
      headers: { origin: 'https://cobblemon.example', host: 'cobblemon.example' },
      body: JSON.stringify({ password: 'test-password' }),
    })
    assert.equal(login.statusCode, 200)
    assert.match(login.headers['Set-Cookie'], /HttpOnly/)
    assert.match(login.headers['Set-Cookie'], /Secure/)
    assert.equal(login.body.includes('test-session-secret'), false)

    const cookie = login.headers['Set-Cookie'].split(';')[0]
    const session = await sessionHandler({
      httpMethod: 'GET',
      headers: { cookie },
    })
    assert.deepEqual(JSON.parse(session.body), { isAdmin: true })
  } finally {
    restore()
  }
})

test('failed login attempts are delayed', async () => {
  const restore = setEnvironment({
    ADMIN_PASSWORD: 'test-password',
    ADMIN_SESSION_SECRET: 'test-session-secret',
  })
  try {
    const startedAt = Date.now()
    const response = await loginHandler({
      httpMethod: 'POST',
      rawUrl: 'https://cobblemon.example/api/admin/login',
      headers: { origin: 'https://cobblemon.example', host: 'cobblemon.example' },
      body: JSON.stringify({ password: 'wrong-password' }),
    })
    assert.equal(response.statusCode, 401)
    assert.ok(Date.now() - startedAt >= 700)
  } finally {
    restore()
  }
})
