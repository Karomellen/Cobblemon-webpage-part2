import { useContext, useEffect, useRef, useState } from 'react'
import Chips from '../components/Chips.jsx'
import Panel from '../components/Panel.jsx'
import { AdminContext } from '../components/AdminContext.jsx'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const API = '/api/announcements'
const DOWNLOAD_BUCKET = 'announcement-downloads'
const MAX_DOWNLOAD_SIZE = 50 * 1024 * 1024
const CATEGORIES = [
  { value: 'Modpack changes', className: 'modpack' },
  { value: 'Events', className: 'events' },
  { value: 'Nice to know', className: 'nice-to-know' },
]
const FILTERS = [
  { id: 'all', label: 'All' },
  ...CATEGORIES.map(({ value }) => ({ id: value, label: value })),
]
const CATEGORY_CLASSES = Object.fromEntries(CATEGORIES.map(({ value, className }) => [value, className]))

function countWords(value) {
  const trimmed = value.trim()
  return trimmed ? trimmed.split(/\s+/u).length : 0
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

function validateDownloadFile(file) {
  if (!file.name.toLowerCase().endsWith('.zip')) return 'Choose a .zip file.'
  if (!file.size) return 'The ZIP file is empty.'
  if (file.size > MAX_DOWNLOAD_SIZE) return 'ZIP files must be 50 MB or smaller.'
  return ''
}

async function discardDownloadUpload(path) {
  const response = await fetch(`${API}?action=discard-upload`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Uploaded ZIP could not be discarded.')
}

async function uploadDownloadFile(file) {
  if (!supabase) throw new Error(supabaseConfigError || 'ZIP upload is unavailable.')

  const response = await fetch(`${API}?action=upload-url`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName: file.name, fileSize: file.size }),
  })
  const upload = await response.json()
  if (!response.ok) throw new Error(upload.error || 'ZIP upload could not be started.')

  try {
    const zipFile = new File([file], file.name, { type: 'application/zip' })
    const { error } = await supabase
      .storage
      .from(DOWNLOAD_BUCKET)
      .uploadToSignedUrl(upload.path, upload.token, zipFile, { contentType: 'application/zip' })
    if (error) throw new Error(error.message)
  } catch (error) {
    try {
      await discardDownloadUpload(upload.path)
    } catch (cleanupError) {
      console.error('Could not clean up an incomplete announcement ZIP upload:', cleanupError.message)
    }
    throw new Error(`ZIP upload failed: ${error.message}`)
  }

  return { downloadPath: upload.path, downloadFilename: file.name }
}

function AnnouncementForm({ initialAnnouncement, onCancel, onSubmit }) {
  const [category, setCategory] = useState(initialAnnouncement?.category ?? '')
  const [title, setTitle] = useState(initialAnnouncement?.title ?? '')
  const [text, setText] = useState(initialAnnouncement?.body ?? '')
  const [signature, setSignature] = useState(initialAnnouncement?.signature ?? '')
  const [downloadFile, setDownloadFile] = useState(null)
  const [removeDownload, setRemoveDownload] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const downloadInputRef = useRef(null)
  const wordCount = countWords(text)
  const isValid = Boolean(category && title.trim() && text.trim() && signature.trim())

  const selectDownloadFile = (event) => {
    const file = event.target.files?.[0] ?? null
    const validationError = file ? validateDownloadFile(file) : ''
    setDownloadError(validationError)
    setDownloadFile(validationError ? null : file)
    if (validationError) event.target.value = ''
    if (file && !validationError) setRemoveDownload(false)
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await onSubmit({ category, title, text, signature, downloadFile, removeDownload })
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="announcement-form card" onSubmit={submit}>
      <label>
        Category
        <select value={category} onChange={(event) => setCategory(event.target.value)} required>
          <option value="" disabled>Select a category</option>
          {CATEGORIES.map(({ value }) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label>
        Title
        <input
          type="text"
          value={title}
          maxLength={80}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </label>
      <label>
        Text
        <textarea value={text} onChange={(event) => setText(event.target.value)} required />
        <span className={`announcement-word-count${wordCount > 500 ? ' is-over-limit' : ''}`} aria-live="polite">
          {wordCount} / 500 words
        </span>
      </label>
      <label>
        Signature
        <input
          type="text"
          value={signature}
          maxLength={40}
          onChange={(event) => setSignature(event.target.value)}
          required
        />
      </label>
      <label>
        Optional modpack ZIP (max 50 MB)
        <input
          ref={downloadInputRef}
          type="file"
          accept=".zip,application/zip"
          onChange={selectDownloadFile}
          disabled={isSubmitting}
        />
      </label>
      {downloadError && <p className="admin-form-error" role="alert">{downloadError}</p>}
      {downloadFile && (
        <p className="announcement-download-status">
          Selected: {downloadFile.name}{initialAnnouncement?.download_filename ? ' (replaces current ZIP)' : ''}
        </p>
      )}
      {!downloadFile && initialAnnouncement?.download_filename && !removeDownload && (
        <div className="announcement-download-status">
          <span>Current ZIP: {initialAnnouncement.download_filename}</span>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              setRemoveDownload(true)
              if (downloadInputRef.current) downloadInputRef.current.value = ''
            }}
            disabled={isSubmitting}
          >
            Remove ZIP
          </button>
        </div>
      )}
      {removeDownload && <p className="announcement-download-status">The ZIP will be removed when you save.</p>}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="announcement-form-actions">
        <button type="submit" className="btn primary" disabled={!isValid || wordCount > 500 || Boolean(downloadError) || isSubmitting}>
          {isSubmitting
            ? downloadFile ? 'Uploading ZIP…' : 'Saving…'
            : initialAnnouncement ? 'Save changes' : 'Post announcement'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
      </div>
    </form>
  )
}

export default function Announcements() {
  const { isAdmin } = useContext(AdminContext)
  const [announcements, setAnnouncements] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const loadControllerRef = useRef(null)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [editingId, setEditingId] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const visibleAnnouncements = announcements.filter(
    (announcement) => categoryFilter === 'all' || announcement.category === categoryFilter,
  )

  useEffect(() => {
    const controller = new AbortController()
    loadControllerRef.current = controller
    fetch(API, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Announcements are unavailable.')
        if (!Array.isArray(data)) throw new Error('Announcement response is invalid.')
        return data
      })
      .then((data) => {
        setAnnouncements(data)
        setLoadState('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setLoadError(error.message)
          setLoadState('error')
        }
      })
    return () => {
      controller.abort()
      if (loadControllerRef.current === controller) loadControllerRef.current = null
    }
  }, [])

  const saveAnnouncement = async ({ downloadFile, removeDownload, ...announcement }, id = null) => {
    let uploadedPath = null
    let data
    try {
      const attachment = downloadFile
        ? await uploadDownloadFile(downloadFile)
        : removeDownload ? { downloadPath: null, downloadFilename: null } : {}
      uploadedPath = attachment.downloadPath ?? null
      const url = id ? `${API}?id=${encodeURIComponent(id)}` : API
      const response = await fetch(url, {
        method: id ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...announcement, ...attachment }),
      })
      data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || `Announcement could not be ${id ? 'updated' : 'saved'}.`)
      }
    } catch (saveError) {
      if (uploadedPath) {
        try {
          await discardDownloadUpload(uploadedPath)
        } catch (cleanupError) {
          console.error('Could not clean up an unlinked announcement ZIP:', cleanupError.message)
        }
      }
      throw saveError
    }
    loadControllerRef.current?.abort()
    loadControllerRef.current = null
    setAnnouncements((current) => (
      id
        ? current.map((item) => item.id === id ? data : item)
        : [data, ...current]
    ).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()))
    setLoadError('')
    setLoadState('loaded')
    setIsFormOpen(false)
    setEditingId(null)
  }

  const deleteAnnouncement = async (id) => {
    setDeleteError('')
    setDeletingId(id)
    try {
      const response = await fetch(`${API}?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Announcement could not be deleted.')
      setAnnouncements((current) => current.filter((announcement) => announcement.id !== id))
      setConfirmDeleteId(null)
    } catch (error) {
      setDeleteError(error.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <Panel
        tone="yellow"
        spriteUrl="https://img.pokemondb.net/sprites/black-white/anim/normal/chatot.gif"
        className="page-head"
      >
        <h1>Announcements</h1>
        <Chips label="Category:" options={FILTERS} value={categoryFilter} onChange={setCategoryFilter} />
      </Panel>

      <Panel className="announcements-content">
        {isAdmin && !isFormOpen && (
          <div className="announcement-admin-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setEditingId(null)
                setIsFormOpen(true)
              }}
            >
              Add announcement
            </button>
          </div>
        )}
        {isAdmin && isFormOpen && (
          <AnnouncementForm
            key={editingId ?? 'new-announcement'}
            initialAnnouncement={announcements.find((item) => item.id === editingId)}
            onCancel={() => {
              setIsFormOpen(false)
              setEditingId(null)
            }}
            onSubmit={(announcement) => saveAnnouncement(announcement, editingId)}
          />
        )}
        {loadState === 'loading' && <p className="announcement-status" role="status">Loading announcements…</p>}
        {loadState === 'error' && <p className="admin-form-error" role="alert">{loadError}</p>}
        {loadState === 'loaded' && announcements.length === 0 && (
          <div className="announcement-empty" role="status">
            <img src="/sprites/psyduck.png" alt="Psyduck" />
            <div>
              <h2>No big news yet!</h2>
              <p>Check back soon for announcements and updates.</p>
            </div>
          </div>
        )}
        {loadState === 'loaded' && announcements.length > 0 && (
          <div className="announcement-list">
            {visibleAnnouncements.map((announcement) => (
              <article key={announcement.id} className="card announcement-card">
                <div className="announcement-card-top">
                  <span className={`tag small announcement-category ${CATEGORY_CLASSES[announcement.category] ?? ''}`}>
                    {announcement.category}
                  </span>
                  <div className="announcement-card-actions">
                    <time className="muted" dateTime={announcement.created_at}>
                      {formatDate(announcement.created_at)}
                    </time>
                    {isAdmin && (
                      <div className="announcement-admin-actions">
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => {
                            setEditingId(announcement.id)
                            setIsFormOpen(true)
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="announcement-delete-button"
                          aria-label={`Delete ${announcement.title}`}
                          title="Delete announcement"
                          onClick={() => {
                            setConfirmDeleteId(announcement.id)
                            setDeleteError('')
                          }}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <h2 className="announcement-title">{announcement.title}</h2>
                <p className="announcement-body">{announcement.body}</p>
                {announcement.download_url && (
                  <a
                    className="btn primary announcement-download"
                    href={announcement.download_url}
                    download={announcement.download_filename}
                  >
                    Download modpack
                  </a>
                )}
                <p className="announcement-signature">{announcement.signature}</p>
                {isAdmin && confirmDeleteId === announcement.id && (
                  <div className="announcement-delete-confirm" role="group" aria-label="Confirm announcement deletion">
                    <p>Are you sure you want to delete this announcement?</p>
                    <div className="announcement-form-actions">
                      <button
                        type="button"
                        className="btn small primary"
                        onClick={() => deleteAnnouncement(announcement.id)}
                        disabled={deletingId === announcement.id}
                      >
                        {deletingId === announcement.id ? 'Deleting…' : 'Delete'}
                      </button>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => {
                          setConfirmDeleteId(null)
                          setDeleteError('')
                        }}
                        disabled={deletingId === announcement.id}
                      >
                        Cancel
                      </button>
                    </div>
                    {deleteError && <p className="admin-form-error" role="alert">{deleteError}</p>}
                  </div>
                )}
              </article>
            ))}
            {visibleAnnouncements.length === 0 && (
              <p className="announcement-status">No announcements in this category yet.</p>
            )}
          </div>
        )}
      </Panel>
    </>
  )
}
