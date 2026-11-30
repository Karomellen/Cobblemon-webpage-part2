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
import {
  addAnnouncementDownloadUrl,
  ANNOUNCEMENT_DOWNLOAD_BUCKET,
  MAX_ANNOUNCEMENT_DOWNLOAD_SIZE,
  validateAnnouncementDownloadUpload,
} from '../netlify/functions/lib/announcement-downloads.js'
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

test('announcement validation accepts optional ZIP attachment metadata and removal', () => {
  const valid = {
    category: 'Modpack changes',
    title: 'Modpack update',
    text: 'Download the latest modpack',
    signature: '- Admin',
  }
  const attached = validateAnnouncement({
    ...valid,
    downloadPath: '123e4567-e89b-12d3-a456-426614174000.zip',
    downloadFilename: 'Cobblemon-Update.zip',
  })
  assert.deepEqual(attached.announcement, {
    category: valid.category,
    title: valid.title,
    body: valid.text,
    signature: valid.signature,
    download_path: '123e4567-e89b-12d3-a456-426614174000.zip',
    download_filename: 'Cobblemon-Update.zip',
  })

  const removed = validateAnnouncement({
    ...valid,
    downloadPath: null,
    downloadFilename: null,
  })
  assert.equal(removed.announcement.download_path, null)
  assert.equal(removed.announcement.download_filename, null)

  assert.match(validateAnnouncement({
    ...valid,
    downloadPath: 'not-a-uuid.zip',
    downloadFilename: 'Cobblemon-Update.zip',
  }).error, /ZIP download details/)
  assert.match(validateAnnouncement({
    ...valid,
    downloadPath: '123e4567-e89b-12d3-a456-426614174000.zip',
  }).error, /provided together/)
})

test('announcement ZIP uploads enforce file names and a 50 MB limit', () => {
  assert.deepEqual(
    validateAnnouncementDownloadUpload({ fileName: 'modpack.zip', fileSize: MAX_ANNOUNCEMENT_DOWNLOAD_SIZE }),
    { fileName: 'modpack.zip' },
  )
  assert.match(
    validateAnnouncementDownloadUpload({ fileName: 'modpack.exe', fileSize: 1024 }).error,
    /valid filename/,
  )
  assert.match(
    validateAnnouncementDownloadUpload({ fileName: 'modpack.zip', fileSize: MAX_ANNOUNCEMENT_DOWNLOAD_SIZE + 1 }).error,
    /50 MB/,
  )
})

test('announcement download URLs preserve the uploaded filename', () => {
  let urlOptions
  const store = {
    storage: {
      from(bucket) {
        assert.equal(bucket, ANNOUNCEMENT_DOWNLOAD_BUCKET)
        return {
          getPublicUrl(path, options) {
            assert.equal(path, '123e4567-e89b-12d3-a456-426614174000.zip')
            urlOptions = options
            return { data: { publicUrl: 'https://storage.example/download?filename=modpack.zip' } }
          },
        }
      },
    },
  }

  const result = addAnnouncementDownloadUrl(store, {
    id: 'announcement-id',
    download_path: '123e4567-e89b-12d3-a456-426614174000.zip',
    download_filename: 'Cobblemon Update.zip',
  })

  assert.deepEqual(urlOptions, { download: 'Cobblemon Update.zip' })
  assert.equal(result.download_filename, 'Cobblemon Update.zip')
  assert.equal(result.download_url, 'https://storage.example/download?filename=modpack.zip')
  assert.equal(Object.hasOwn(result, 'download_path'), false)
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

test('announcement ZIP upload URL requests reject requests without an admin session', async () => {
  const restore = setEnvironment({ ADMIN_SESSION_SECRET: '' })
  try {
    const response = await announcementsHandler({
      httpMethod: 'POST',
      rawUrl: 'https://cobblemon.example/api/announcements?action=upload-url',
      queryStringParameters: { action: 'upload-url' },
      headers: {
        origin: 'https://cobblemon.example',
        host: 'cobblemon.example',
      },
      body: JSON.stringify({ fileName: 'modpack.zip', fileSize: 1024 }),
    })

    assert.equal(response.statusCode, 401)
    assert.deepEqual(JSON.parse(response.body), { error: 'Admin login is required.' })
  } finally {
    restore()
  }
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
