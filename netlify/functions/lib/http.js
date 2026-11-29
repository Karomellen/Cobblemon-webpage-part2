export function jsonResponse(statusCode, value, headers = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
    body: JSON.stringify(value),
  }
}

export function parseJsonBody(event) {
  if (typeof event.body !== 'string') return { ok: false }

  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body
    return { ok: true, value: JSON.parse(body) }
  } catch {
    return { ok: false }
  }
}
