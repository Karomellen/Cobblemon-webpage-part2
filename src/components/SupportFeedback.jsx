import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useDiscordAuth } from './DiscordAuthContext.jsx'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const MAX_WORDS = 300
const CATEGORIES = [
  { value: 'wishes', label: 'Wishes' },
  { value: 'bug', label: 'Bug' },
  { value: 'performance', label: 'Performance' },
]
const FILTERS = [{ value: 'all', label: 'All' }, ...CATEGORIES]
const DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function countWords(value) {
  return value.trim().split(/\s+/).filter(Boolean).length
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : DATE_FORMATTER.format(date)
}

function FeedbackAuthor({ username, avatarUrl }) {
  const [hasAvatarError, setHasAvatarError] = useState(false)
  const initial = Array.from(username.trim())[0]?.toUpperCase() ?? 'D'

  return (
    <span className="feedback-author">
      {avatarUrl && !hasAvatarError ? (
        <img
          className="feedback-author-avatar"
          src={avatarUrl}
          alt=""
          loading="lazy"
          onError={() => setHasAvatarError(true)}
        />
      ) : (
        <span className="feedback-author-avatar feedback-author-avatar-fallback" aria-hidden="true">
          {initial}
        </span>
      )}
      <span className="feedback-author-name">{username}</span>
    </span>
  )
}

function FeedbackEditForm({ post, onSave, onCancel }) {
  const [category, setCategory] = useState(post.category)
  const [title, setTitle] = useState(post.title)
  const [comment, setComment] = useState(post.comment)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const wordCount = countWords(comment)

  const submitEdit = async (event) => {
    event.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedComment = comment.trim()
    if (!trimmedTitle || !trimmedComment) {
      setError('Please enter both a title and a comment.')
      return
    }
    if (wordCount > MAX_WORDS) {
      setError(`Please keep your comment to ${MAX_WORDS} words or fewer.`)
      return
    }

    setIsSaving(true)
    setError('')
    try {
      await onSave(post, { category, title: trimmedTitle, comment: trimmedComment })
    } catch (saveError) {
      console.error('Could not update support feedback:', saveError.message)
      setError('Your changes could not be saved. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="feedback-form feedback-edit-form" onSubmit={submitEdit}>
      <label>
        Category
        <select value={category} onChange={(event) => setCategory(event.target.value)}>
          {CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </label>
      <label>
        Title
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          required
        />
      </label>
      <label>
        Comment
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          required
          rows={5}
        />
        <span className={`feedback-word-count${wordCount > MAX_WORDS ? ' is-over-limit' : ''}`} aria-live="polite">
          {wordCount} / {MAX_WORDS} words
        </span>
      </label>
      {error && <p className="feedback-error" role="alert">{error}</p>}
      <div className="feedback-edit-actions">
        <button
          type="submit"
          className="btn primary"
          disabled={isSaving || !title.trim() || !comment.trim() || wordCount > MAX_WORDS}
        >
          {isSaving ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" className="btn small" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function SupportFeedback() {
  const {
    user,
    isLoading: isAuthLoading,
    signInWithDiscord,
  } = useDiscordAuth()
  const [feedback, setFeedback] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [filter, setFilter] = useState('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isLoginPromptOpen, setIsLoginPromptOpen] = useState(false)
  const [editingPostId, setEditingPostId] = useState(null)
  const [confirmDeletePostId, setConfirmDeletePostId] = useState(null)
  const [deletingPostId, setDeletingPostId] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [category, setCategory] = useState('wishes')
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitMessage, setSubmitMessage] = useState('')
  const [isLoginPending, setIsLoginPending] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const wordCount = countWords(comment)

  useEffect(() => {
    setIsFormOpen(false)
    setIsLoginPromptOpen(false)
    setEditingPostId(null)
    setConfirmDeletePostId(null)
    setDeleteError('')
  }, [user?.id])

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setLoadError('')

    if (!supabase) {
      setLoadError(supabaseConfigError)
      setLoadState('error')
      return () => { active = false }
    }

    supabase
      .from('support_feedback')
      .select('id, user_id, category, title, comment, avatar_url, created_at, profile:profiles(discord_name)')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) throw error
        if (!Array.isArray(data)) throw new Error('Feedback response is invalid.')
        if (active) {
          setFeedback(data)
          setLoadState('loaded')
        }
      })
      .catch((error) => {
        if (active) {
          console.error('Could not load support feedback:', error.message)
          setLoadError('Feedback could not be loaded right now. Please try again later.')
          setLoadState('error')
        }
      })

    return () => { active = false }
  }, [refreshKey])

  const handleLogin = async () => {
    setLoginError('')
    setIsLoginPending(true)
    try {
      await signInWithDiscord()
    } catch (error) {
      setLoginError(error.message)
      setIsLoginPending(false)
    }
  }

  const toggleFeedbackForm = () => {
    if (user) {
      setIsLoginPromptOpen(false)
      setIsFormOpen((isOpen) => !isOpen)
      setFormError('')
      setSubmitMessage('')
      return
    }

    setIsLoginPromptOpen((isOpen) => !isOpen)
    setLoginError('')
  }

  const saveEditedFeedback = async (post, changes) => {
    if (!user || !supabase) throw new Error('You must be logged in to edit feedback.')

    const { data, error } = await supabase
      .from('support_feedback')
      .update(changes)
      .eq('id', post.id)
      .eq('user_id', user.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('This feedback post is no longer available.')

    setFeedback((current) => current.map((item) => (
      item.id === post.id ? { ...item, ...changes } : item
    )))
    setEditingPostId(null)
  }

  const deleteFeedback = async (postId) => {
    if (!user || !supabase || deletingPostId) return

    setDeletingPostId(postId)
    setDeleteError('')
    try {
      const { data, error } = await supabase
        .from('support_feedback')
        .delete()
        .eq('id', postId)
        .eq('user_id', user.id)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('This feedback post is no longer available.')

      setFeedback((current) => current.filter((post) => post.id !== postId))
      setConfirmDeletePostId(null)
    } catch (error) {
      console.error('Could not delete support feedback:', error.message)
      setDeleteError('This post could not be deleted. Please try again.')
    } finally {
      setDeletingPostId(null)
    }
  }

  const submitFeedback = async (event) => {
    event.preventDefault()
    if (!user || !supabase || isSubmitting) return

    const trimmedTitle = title.trim()
    const trimmedComment = comment.trim()
    if (!trimmedTitle || !trimmedComment) {
      setFormError('Please enter both a title and a comment.')
      return
    }
    if (wordCount > MAX_WORDS) {
      setFormError(`Please keep your comment to ${MAX_WORDS} words or fewer.`)
      return
    }

    setIsSubmitting(true)
    setFormError('')
    setSubmitMessage('')
    try {
      const { error } = await supabase
        .from('support_feedback')
        .insert({
          user_id: user.id,
          category,
          title: trimmedTitle,
          comment: trimmedComment,
        })
      if (error) throw error

      setTitle('')
      setComment('')
      setCategory('wishes')
      setFilter('all')
      setSubmitMessage('Thanks! Your feedback has been posted.')
      setIsFormOpen(false)
      setRefreshKey((current) => current + 1)
    } catch (error) {
      console.error('Could not post support feedback:', error.message)
      setFormError('Your feedback could not be posted. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredFeedback = filter === 'all'
    ? feedback
    : feedback.filter((post) => post.category === filter)

  return (
    <div className="support-feedback">
      <div className="support-feedback-heading">
        <h2 className="title-lg">Feedback</h2>
        <p>Share a wish, report a bug, or tell us how the event is running for you.</p>
      </div>

      <button
        type="button"
        className="btn primary feedback-toggle"
        onClick={toggleFeedbackForm}
        disabled={isAuthLoading}
        aria-expanded={user ? isFormOpen : isLoginPromptOpen}
      >
        {user && isFormOpen ? 'Cancel' : 'Write feedback'}
      </button>

      <AnimatePresence initial={false}>
        {user && isFormOpen && (
          <motion.form
            key="feedback-form"
            className="card feedback-form"
            onSubmit={submitFeedback}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <label>
              Category
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label>
              Title
              <input
                type="text"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value)
                  setFormError('')
                  setSubmitMessage('')
                }}
                maxLength={80}
                required
              />
            </label>
            <label>
              Comment
              <textarea
                value={comment}
                onChange={(event) => {
                  setComment(event.target.value)
                  setFormError('')
                  setSubmitMessage('')
                }}
                required
                rows={5}
              />
              <span className={`feedback-word-count${wordCount > MAX_WORDS ? ' is-over-limit' : ''}`} aria-live="polite">
                {wordCount} / {MAX_WORDS} words
              </span>
            </label>
            {formError && <p className="feedback-error" role="alert">{formError}</p>}
            {submitMessage && <p className="feedback-success" role="status">{submitMessage}</p>}
            <button
              type="submit"
              className="btn primary feedback-submit"
              disabled={isSubmitting || !title.trim() || !comment.trim() || wordCount > MAX_WORDS}
            >
              {isSubmitting ? 'Posting…' : 'Post feedback'}
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {!user && isLoginPromptOpen && (
          <motion.div
            key="feedback-login-prompt"
            className="card feedback-login-prompt"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <p>Log in with Discord to share feedback with the community.</p>
            <button
              type="button"
              className="btn primary"
              onClick={handleLogin}
              disabled={isLoginPending}
            >
              {isLoginPending ? 'Opening Discord…' : 'Log in to post feedback'}
            </button>
            {loginError && <p className="feedback-error" role="alert">{loginError}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      <section className="feedback-list-section" aria-label="Community feedback">
        <div className="chips feedback-filters" role="group" aria-label="Filter feedback by category">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`chip${filter === item.value ? ' active' : ''}`}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loadState === 'loading' && <p className="card feedback-status" role="status">Loading feedback…</p>}
        {loadState === 'error' && <p className="card feedback-error" role="alert">{loadError}</p>}
        {loadState === 'loaded' && filteredFeedback.length === 0 && (
          <p className="card feedback-status">
            {feedback.length === 0 ? 'No feedback yet. Be the first to share yours!' : 'No feedback in this category yet.'}
          </p>
        )}
        {loadState === 'loaded' && filteredFeedback.length > 0 && (
          <div className="feedback-post-list">
            {filteredFeedback.map((post) => {
              const categoryLabel = CATEGORIES.find((item) => item.value === post.category)?.label ?? post.category
              const isOwner = user?.id === post.user_id
              return (
                <article key={post.id} className="card feedback-post">
                  {editingPostId === post.id ? (
                    <FeedbackEditForm
                      post={post}
                      onSave={saveEditedFeedback}
                      onCancel={() => setEditingPostId(null)}
                    />
                  ) : (
                    <>
                      <div className="feedback-post-heading">
                        <span className={`feedback-category feedback-category-${post.category}`}>{categoryLabel}</span>
                        <h3>{post.title}</h3>
                      </div>
                      <p className="feedback-post-comment">{post.comment}</p>
                      <p className="feedback-post-meta">
                        <FeedbackAuthor
                          username={post.profile?.discord_name || 'Discord user'}
                          avatarUrl={post.avatar_url}
                        />
                        <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
                      </p>
                      {isOwner && (
                        <div className="feedback-post-actions">
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => {
                              setConfirmDeletePostId(null)
                              setEditingPostId(post.id)
                            }}
                            disabled={deletingPostId !== null}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn small feedback-delete-button"
                            onClick={() => {
                              setEditingPostId(null)
                              setConfirmDeletePostId(post.id)
                              setDeleteError('')
                            }}
                            disabled={deletingPostId !== null}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                      {isOwner && confirmDeletePostId === post.id && (
                        <div className="feedback-delete-confirm" role="group" aria-label={`Confirm deletion of ${post.title}`}>
                          <p>Delete this post? This can’t be undone.</p>
                          {deleteError && <p className="feedback-error" role="alert">{deleteError}</p>}
                          <div className="feedback-edit-actions">
                            <button
                              type="button"
                              className="btn small"
                              onClick={() => {
                                setConfirmDeletePostId(null)
                                setDeleteError('')
                              }}
                              disabled={deletingPostId !== null}
                            >
                              Keep post
                            </button>
                            <button
                              type="button"
                              className="btn small feedback-delete-button"
                              onClick={() => deleteFeedback(post.id)}
                              disabled={deletingPostId !== null}
                            >
                              {deletingPostId === post.id ? 'Deleting…' : 'Delete post'}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
