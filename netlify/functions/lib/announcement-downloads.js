import { randomUUID } from 'node:crypto'

export const ANNOUNCEMENT_DOWNLOAD_BUCKET = 'announcement-downloads'
export const MAX_ANNOUNCEMENT_DOWNLOAD_SIZE = 50 * 1024 * 1024

const DOWNLOAD_FILENAME_MAX_LENGTH = 120
const DOWNLOAD_PATH_PATTERN = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.zip$/i

export function isValidAnnouncementDownloadPath(path) {
  return typeof path === 'string' && DOWNLOAD_PATH_PATTERN.test(path)
}

export function normalizeAnnouncementDownloadFilename(value) {
  if (typeof value !== 'string') return null
  const filename = value.trim()
  if (
    !filename
    || Array.from(filename).length > DOWNLOAD_FILENAME_MAX_LENGTH
    || /[\\/\u0000-\u001f\u007f]/u.test(filename)
    || !/\.zip$/iu.test(filename)
  ) {
    return null
  }
  return filename
}

export function validateAnnouncementDownloadUpload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'ZIP upload details are invalid.' }
  }
  if (Object.keys(value).some((key) => !['fileName', 'fileSize'].includes(key))) {
    return { error: 'ZIP upload details contain an unsupported field.' }
  }
  const fileName = normalizeAnnouncementDownloadFilename(value.fileName)
  if (!fileName) return { error: 'Choose a ZIP file with a valid filename.' }
  if (!Number.isSafeInteger(value.fileSize) || value.fileSize < 1) {
    return { error: 'ZIP file size is invalid.' }
  }
  if (value.fileSize > MAX_ANNOUNCEMENT_DOWNLOAD_SIZE) {
    return { error: 'ZIP files must be 50 MB or smaller.' }
  }
  return { fileName }
}

export async function createAnnouncementDownloadUpload(store) {
  const path = `${randomUUID()}.zip`
  const { data, error } = await store
    .storage
    .from(ANNOUNCEMENT_DOWNLOAD_BUCKET)
    .createSignedUploadUrl(path)
  if (error) throw error
  if (!data?.path || !data?.token) {
    throw new Error('Supabase did not return a signed ZIP upload URL.')
  }
  return { path: data.path, token: data.token }
}

export async function removeAnnouncementDownload(store, path) {
  if (!isValidAnnouncementDownloadPath(path)) {
    throw new Error('Announcement ZIP storage path is invalid.')
  }
  const { error } = await store
    .storage
    .from(ANNOUNCEMENT_DOWNLOAD_BUCKET)
    .remove([path])
  if (error) throw error
}

export function addAnnouncementDownloadUrl(store, announcement) {
  const {
    download_path: downloadPath,
    download_filename: downloadFilename,
    ...publicAnnouncement
  } = announcement
  return {
    ...publicAnnouncement,
    download_filename: downloadFilename,
    download_url: downloadPath
      ? store.storage
        .from(ANNOUNCEMENT_DOWNLOAD_BUCKET)
        .getPublicUrl(downloadPath, { download: downloadFilename })
        .data.publicUrl
      : null,
  }
}
