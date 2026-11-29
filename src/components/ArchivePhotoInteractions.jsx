import { useEffect, useState } from 'react'
import { useDiscordAuth } from './DiscordAuthContext.jsx'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const REACTION_TYPES = [
  { type: 'heart', emoji: '❤️', label: 'Heart' },
  { type: 'laugh', emoji: '😂', label: 'Laugh' },
  { type: 'sad', emoji: '😢', label: 'Sad' },
]
const COMMENT_MAX_LENGTH = 300

function getCharacterCount(value) {
  return Array.from(value).length
}

function limitCharacters(value, limit) {
  return Array.from(value).slice(0, limit).join('')
}

export function ArchiveReactionBar({
  photoId,
  reactions,
  user,
  onToggle,
  onLoginRequired,
  pendingReactions,
  isReady = true,
}) {
  return (
    <div className="archive-reactions" aria-label="Photo reactions">
      {REACTION_TYPES.map(({ type, emoji, label }) => {
        const count = reactions.filter((reaction) => (
          reaction.photo_id === photoId && reaction.type === type
        )).length
        const isActive = Boolean(user && reactions.some((reaction) => (
          reaction.photo_id === photoId
          && reaction.type === type
          && reaction.user_id === user.id
        )))
        const isPending = pendingReactions.has(`${photoId}:${type}`)

        return (
          <button
            key={type}
            type="button"
            className={`archive-reaction-button${isActive ? ' is-active' : ''}`}
            aria-label={`${label}, ${count}${isActive ? ', selected' : ''}`}
            aria-pressed={isActive}
            disabled={isPending || (Boolean(user) && !isReady)}
            onClick={() => (user ? onToggle(photoId, type) : onLoginRequired(photoId))}
          >
            <span aria-hidden="true">{emoji}</span>
            <span>{count}</span>
          </button>
        )
      })}
    </div>
  )
}

function formatRelativeTime(value) {
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return ''

  const seconds = (timestamp - Date.now()) / 1000
  const units = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
    ['second', 1],
  ]
  const [unit, length] = units.find(([, unitLength]) => Math.abs(seconds) >= unitLength)
    ?? units[units.length - 1]
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(
    Math.round(seconds / length),
    unit,
  )
}

function getUserName(user) {
  return user?.user_metadata?.global_name
    || user?.user_metadata?.full_name
    || user?.user_metadata?.name
    || 'Discord user'
}

export default function ArchivePhotoInteractions({
  issue,
  reactions,
  onToggleReaction,
  pendingReactions,
  isReady,
  onCommentCountChange,
}) {
  const {
    user,
    isArchiveAdmin,
    adminCheckError,
    signInWithDiscord,
  } = useDiscordAuth()
  const [comments, setComments] = useState([])
  const [isLoadingComments, setIsLoadingComments] = useState(true)
  const [commentError, setCommentError] = useState('')
  const [commentDraft, setCommentDraft] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingCommentId, setDeletingCommentId] = useState(null)
  const [showLoginPrompt, setShowLoginPrompt] = useState(false)
  const [isLoginPending, setIsLoginPending] = useState(false)
  const [loginError, setLoginError] = useState('')

  useEffect(() => {
    let active = true
    setIsLoadingComments(true)
    setCommentError('')

    if (!supabase) {
      setCommentError(supabaseConfigError)
      setIsLoadingComments(false)
      return () => { active = false }
    }

    const loadComments = async () => {
      const { data: rows, error } = await supabase
        .from('comments')
        .select('id, photo_id, user_id, text, created_at')
        .eq('photo_id', issue.id)
        .order('created_at', { ascending: true })
      if (error) throw error

      const userIds = [...new Set(rows.map((comment) => comment.user_id))]
      let profiles = []
      if (userIds.length > 0) {
        const { data, error: profileError } = await supabase
          .from('profiles')
          .select('user_id, discord_name, avatar_url')
          .in('user_id', userIds)
        if (profileError) throw profileError
        profiles = data
      }

      const profileByUserId = new Map(profiles.map((profile) => [profile.user_id, profile]))
      const loadedComments = rows.map((comment) => ({
        ...comment,
        profile: profileByUserId.get(comment.user_id),
      }))
      if (active) {
        setComments(loadedComments)
        onCommentCountChange(issue.id, loadedComments.length)
        setIsLoadingComments(false)
      }
    }

    loadComments().catch((error) => {
      if (active) {
        console.error('Could not load Archive comments:', error.message)
        setCommentError('Comments are unavailable right now. Please try again later.')
        setIsLoadingComments(false)
      }
    })

    return () => { active = false }
  }, [issue.id, onCommentCountChange])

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

  const showLogin = () => {
    setShowLoginPrompt(true)
    setLoginError('')
  }

  const submitComment = async (event) => {
    event.preventDefault()
    if (!user) {
      showLogin()
      return
    }

    const text = commentDraft.trim()
    if (!text || getCharacterCount(text) > COMMENT_MAX_LENGTH) return

    setCommentError('')
    setIsSubmitting(true)
    try {
      if (!supabase) throw new Error(supabaseConfigError)
      const { data, error } = await supabase
        .from('comments')
        .insert({ photo_id: issue.id, user_id: user.id, text })
        .select('id, photo_id, user_id, text, created_at')
        .single()
      if (error) throw error

      const profile = {
        discord_name: getUserName(user),
        avatar_url: user.user_metadata?.avatar_url ?? null,
      }
      const updatedComments = [...comments, { ...data, profile }]
      setComments(updatedComments)
      onCommentCountChange(issue.id, updatedComments.length)
      setCommentDraft('')
    } catch (error) {
      console.error('Could not post Archive comment:', error.message)
      setCommentError(error.message || 'Comment could not be posted.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const deleteComment = async (commentId) => {
    setCommentError('')
    setDeletingCommentId(commentId)
    try {
      if (!supabase) throw new Error(supabaseConfigError)
      const { data, error } = await supabase
        .from('comments')
        .delete()
        .eq('id', commentId)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('This comment is no longer available.')

      const updatedComments = comments.filter((comment) => comment.id !== commentId)
      setComments(updatedComments)
      onCommentCountChange(issue.id, updatedComments.length)
    } catch (error) {
      console.error('Could not delete Archive comment:', error.message)
      setCommentError(error.message || 'Comment could not be deleted.')
    } finally {
      setDeletingCommentId(null)
    }
  }

  return (
    <section className="archive-photo-discussion" aria-label="Photo reactions and comments">
      <ArchiveReactionBar
        photoId={issue.id}
        reactions={reactions}
        user={user}
        onToggle={onToggleReaction}
        onLoginRequired={showLogin}
        pendingReactions={pendingReactions}
        isReady={isReady}
      />
      {adminCheckError && <p className="archive-interaction-error" role="alert">{adminCheckError}</p>}

      <div className="archive-comments">
        <h3>Comments ({comments.length})</h3>
        {isLoadingComments && <p className="muted" role="status">Loading comments…</p>}
        {commentError && <p className="archive-interaction-error" role="alert">{commentError}</p>}
        {!isLoadingComments && !commentError && comments.length === 0 && (
          <p className="muted">No comments yet. Start the conversation!</p>
        )}
        {comments.map((comment) => {
          const canDelete = user && (comment.user_id === user.id || isArchiveAdmin)
          const name = comment.profile?.discord_name
            || (comment.user_id === user?.id ? getUserName(user) : 'Discord user')
          const avatarUrl = comment.profile?.avatar_url
            || (comment.user_id === user?.id ? user.user_metadata?.avatar_url : null)

          return (
            <article key={comment.id} className="archive-comment">
              {avatarUrl ? (
                <img className="archive-comment-avatar" src={avatarUrl} alt="" loading="lazy" />
              ) : (
                <span className="archive-comment-avatar archive-comment-avatar-placeholder" aria-hidden="true">
                  {name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="archive-comment-body">
                <div className="archive-comment-meta">
                  <strong>{name}</strong>
                  <time dateTime={comment.created_at}>{formatRelativeTime(comment.created_at)}</time>
                  {canDelete && (
                    <button
                      type="button"
                      className="archive-comment-delete"
                      onClick={() => deleteComment(comment.id)}
                      disabled={deletingCommentId !== null}
                      aria-label={`Delete comment by ${name}`}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="archive-comment-text">{comment.text}</p>
              </div>
            </article>
          )
        })}
      </div>

      {user ? (
        <form className="archive-comment-form" onSubmit={submitComment}>
          <label className="visually-hidden" htmlFor={`archive-comment-${issue.id}`}>
            Add a comment
          </label>
          <textarea
            id={`archive-comment-${issue.id}`}
            value={commentDraft}
            onChange={(event) => setCommentDraft(limitCharacters(event.target.value, COMMENT_MAX_LENGTH))}
            rows={3}
            placeholder="Write something kind…"
            disabled={isSubmitting}
          />
          <div className="archive-comment-form-footer">
            <span aria-live="polite">{getCharacterCount(commentDraft)} / {COMMENT_MAX_LENGTH}</span>
            <button type="submit" className="btn small primary" disabled={!commentDraft.trim() || isSubmitting}>
              {isSubmitting ? 'Posting…' : 'Post comment'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <label className="visually-hidden" htmlFor={`archive-comment-login-${issue.id}`}>
            Add a comment
          </label>
          <textarea
            id={`archive-comment-login-${issue.id}`}
            className="archive-comment-login-box"
            placeholder="Write a comment…"
            readOnly
            rows={2}
            onClick={showLogin}
            onFocus={showLogin}
          />
          {showLoginPrompt && (
            <div className="archive-login-prompt" role="status">
              <span>Log in with Discord to join the fun!</span>
              <button
                type="button"
                className="btn small primary"
                onClick={handleLogin}
                disabled={isLoginPending}
              >
                Log in with Discord
              </button>
              {loginError && <p role="alert">{loginError}</p>}
            </div>
          )}
        </>
      )}
    </section>
  )
}
