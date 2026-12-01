import { useEffect, useState } from 'react'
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
      .select('id, category, title, comment, created_at, profile:profiles(discord_name)')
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

      {isAuthLoading ? (
        <p className="card feedback-status" role="status">Checking your sign-in…</p>
      ) : user ? (
        <form className="card feedback-form" onSubmit={submitFeedback}>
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
        </form>
      ) : (
        <div className="card feedback-login-prompt">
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
        </div>
      )}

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
              return (
                <article key={post.id} className="card feedback-post">
                  <div className="feedback-post-heading">
                    <span className={`feedback-category feedback-category-${post.category}`}>{categoryLabel}</span>
                    <h3>{post.title}</h3>
                  </div>
                  <p className="feedback-post-comment">{post.comment}</p>
                  <p className="feedback-post-meta">
                    <span>{post.profile?.discord_name || 'Discord user'}</span>
                    <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
                  </p>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
