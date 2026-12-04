import { useCallback, useEffect, useRef, useState } from 'react'
import ImageCarousel from '../components/ImageCarousel.jsx'
import ArchivePhotoInteractions, { ArchiveReactionBar } from '../components/ArchivePhotoInteractions.jsx'
import { useDiscordAuth } from '../components/DiscordAuthContext.jsx'
import Panel from '../components/Panel.jsx'
import { addDiscordNamesToReactions, getDiscordDisplayName } from '../lib/reaction-profiles.js'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const API = import.meta.env.VITE_API_BASE ?? ''
const INITIAL_VISIBLE_COUNT = 3
const VISIBLE_INCREMENT = 3
const REFRESH_DELAY_MS = 3000

function formatArchiveDate(value) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

function ArchiveAttribution({ issue, showSubtext = false }) {
  const uploaderName = issue.uploader_username || 'Discord user'

  return (
    <>
      <p className="muted">{formatArchiveDate(issue.date)}</p>
      {issue.uploader_discord_id && (
        <div className="archive-uploader">
          {issue.uploader_avatar_url ? (
            <img
              className="calendar-avatar"
              src={issue.uploader_avatar_url}
              alt={`${uploaderName}'s profile`}
              loading="lazy"
            />
          ) : (
            <span
              className="calendar-avatar calendar-avatar-placeholder"
              role="img"
              aria-label={`Discord profile picture placeholder for ${uploaderName}`}
            />
          )}
          <p className="muted">
            Uploaded by{' '}
            <a
              href={`https://discord.com/users/${encodeURIComponent(issue.uploader_discord_id)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {uploaderName}
            </a>
          </p>
        </div>
      )}
      {showSubtext && <span>{issue.subtext}</span>}
    </>
  )
}

export default function Archive() {
  const { user, signInWithDiscord } = useDiscordAuth()
  const [sort, setSort] = useState('newest')
  const [uploaderId, setUploaderId] = useState('')
  const [uploaders, setUploaders] = useState([])
  const [uploadersLoadState, setUploadersLoadState] = useState('loading')
  const [page, setPage] = useState(1)
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT)
  const [hasMore, setHasMore] = useState(false)
  const [viewerIndex, setViewerIndex] = useState(null)
  const [issues, setIssues] = useState([])
  const [reactions, setReactions] = useState([])
  const [commentCounts, setCommentCounts] = useState({})
  const [areInteractionsReady, setAreInteractionsReady] = useState(false)
  const [interactionsError, setInteractionsError] = useState('')
  const [pendingReactions, setPendingReactions] = useState(new Set())
  const [loginPromptPhotoId, setLoginPromptPhotoId] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [isLoginPending, setIsLoginPending] = useState(false)
  const [loadState, setLoadState] = useState('loading')
  const [refreshKey, setRefreshKey] = useState(0)
  const triggerRef = useRef(null)
  const refreshTimerRef = useRef(null)
  const pendingReactionKeysRef = useRef(new Set())
  const isRefreshing = loadState === 'loading' || uploadersLoadState === 'loading'

  useEffect(() => {
    const controller = new AbortController()

    fetch(`${API}/api/archive/uploaders`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Uploader list is unavailable.')
        return response.json()
      })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Uploader list is invalid.')
        setUploaders(data)
        setUploadersLoadState('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setUploadersLoadState('error')
      })

    return () => controller.abort()
  }, [refreshKey])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ page: String(page), sort })
    if (uploaderId) params.set('uploader', uploaderId)

    fetch(`${API}/api/archive?${params}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Archive is unavailable.')
        return response.json()
      })
      .then((data) => {
        if (!data || !Array.isArray(data.items) || typeof data.hasMore !== 'boolean') {
          throw new Error('Archive response is invalid.')
        }
        setIssues(data.items)
        setHasMore(data.hasMore)
        setVisibleCount(INITIAL_VISIBLE_COUNT)
        setLoadState('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setLoadState('error')
      })

    return () => controller.abort()
  }, [page, sort, uploaderId, refreshKey])

  useEffect(() => {
    let active = true
    const photoIds = issues.map((issue) => issue.id)

    setReactions([])
    setCommentCounts({})
    setInteractionsError('')
    setAreInteractionsReady(false)

    if (loadState !== 'loaded') return () => { active = false }
    if (photoIds.length === 0) {
      setAreInteractionsReady(true)
      return () => { active = false }
    }
    if (!supabase) {
      setInteractionsError(supabaseConfigError)
      return () => { active = false }
    }

    const loadInteractions = async () => {
      const [reactionResult, commentResult] = await Promise.all([
        supabase
          .from('reactions')
          .select('photo_id, user_id, type')
          .in('photo_id', photoIds),
        supabase
          .from('comments')
          .select('photo_id')
          .in('photo_id', photoIds),
      ])
      if (reactionResult.error) throw reactionResult.error
      if (commentResult.error) throw commentResult.error
      const reactionsWithNames = await addDiscordNamesToReactions(reactionResult.data)

      const counts = {}
      for (const comment of commentResult.data) {
        counts[comment.photo_id] = (counts[comment.photo_id] ?? 0) + 1
      }
      if (active) {
        setReactions(reactionsWithNames)
        setCommentCounts(counts)
        setAreInteractionsReady(true)
      }
    }

    loadInteractions().catch((error) => {
      if (active) {
        console.error('Could not load Archive reactions and comment counts:', error.message)
        setInteractionsError('Reactions and comment counts are unavailable right now.')
      }
    })

    return () => { active = false }
  }, [issues, loadState, user?.id])

  useEffect(() => {
    if (user) setLoginPromptPhotoId(null)
  }, [user])

  const visibleIssues = issues.slice(0, visibleCount)
  const canLoadMore = visibleCount < issues.length
  const canLoadNextPage = !canLoadMore && hasMore

  useEffect(() => {
    if (viewerIndex === null) triggerRef.current?.focus()
  }, [viewerIndex])

  useEffect(() => () => {
    if (refreshTimerRef.current !== null) window.clearTimeout(refreshTimerRef.current)
  }, [])

  const openImage = (event, index) => {
    triggerRef.current = event.currentTarget
    setViewerIndex(index)
  }

  const changeSort = (event) => {
    setLoadState('loading')
    setSort(event.target.value)
    setPage(1)
  }

  const changeUploader = (event) => {
    setLoadState('loading')
    setUploaderId(event.target.value)
    setPage(1)
  }

  const changePage = (nextPage) => {
    setLoadState('loading')
    setPage(nextPage)
  }

  const refreshArchive = () => {
    setLoadState('loading')
    setUploadersLoadState('loading')
    window.clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null
      setRefreshKey((current) => current + 1)
    }, REFRESH_DELAY_MS)
  }

  const updateCommentCount = useCallback((photoId, count) => {
    setCommentCounts((current) => ({ ...current, [photoId]: count }))
  }, [])

  const toggleReaction = async (photoId, type) => {
    if (!user || !supabase) return

    const key = `${photoId}:${type}`
    if (pendingReactionKeysRef.current.has(key)) return
    pendingReactionKeysRef.current.add(key)
    setPendingReactions(new Set(pendingReactionKeysRef.current))

    const existing = reactions.find((reaction) => (
      reaction.photo_id === photoId
      && reaction.type === type
      && reaction.user_id === user.id
    ))
    if (existing) {
      setReactions((current) => current.filter((reaction) => (
        !(reaction.photo_id === photoId && reaction.type === type && reaction.user_id === user.id)
      )))
    } else {
      setReactions((current) => [...current, {
        photo_id: photoId,
        user_id: user.id,
        type,
        discord_name: getDiscordDisplayName(user),
      }])
    }

    try {
      const result = existing
        ? await supabase
          .from('reactions')
          .delete()
          .eq('photo_id', photoId)
          .eq('user_id', user.id)
          .eq('type', type)
        : await supabase
          .from('reactions')
          .insert({ photo_id: photoId, user_id: user.id, type })
      if (result.error) throw result.error
      setInteractionsError('')
    } catch (error) {
      console.error('Could not update Archive reaction:', error.message)
      setReactions((current) => {
        const hasReaction = current.some((reaction) => (
          reaction.photo_id === photoId
          && reaction.type === type
          && reaction.user_id === user.id
        ))
        if (existing && !hasReaction) return [...current, existing]
        if (!existing && hasReaction) {
          return current.filter((reaction) => (
            !(reaction.photo_id === photoId && reaction.type === type && reaction.user_id === user.id)
          ))
        }
        return current
      })
      setInteractionsError('Your reaction could not be saved. Please try again.')
    } finally {
      pendingReactionKeysRef.current.delete(key)
      setPendingReactions(new Set(pendingReactionKeysRef.current))
    }
  }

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

  const slides = issues.map((issue) => ({
    id: issue.id,
    title: issue.username,
    caption: <ArchiveAttribution issue={issue} showSubtext />,
    src: issue.image_url,
    alt: `${issue.username}'s newspaper`,
    aspectRatio: '3 / 4',
    extraContent: (
      <ArchivePhotoInteractions
        key={issue.id}
        issue={issue}
        reactions={reactions}
        onToggleReaction={toggleReaction}
        pendingReactions={pendingReactions}
        isReady={areInteractionsReady}
        onCommentCountChange={updateCommentCount}
      />
    ),
  }))

  return (
    <>
      <Panel
        tone="yellow"
        spriteUrl="https://img.pokemondb.net/sprites/black-white/anim/normal/smeargle.gif"
        spriteHref="https://pokemondb.net/pokedex/smeargle"
        spriteAlt="Smeargle"
        className="page-head"
      >
        <h1>Archive</h1>
        <p>Snapshots from the snowy trail! Post a pic in #cobblemon on Discord with /archive and it'll show up here, sorted by name and date.</p>
      </Panel>

      <Panel sprite="mudkip" count={3}>
        <div className="inset archive-inset">
          <div className="archive-filters">
            <div className="archive-filter-group">
              <label className="archive-filter" htmlFor="archive-uploader">
                <span>Uploaded by</span>
                <select
                  id="archive-uploader"
                  value={uploaderId}
                  onChange={changeUploader}
                  disabled={uploadersLoadState !== 'loaded'}
                >
                  <option value="">All uploaders</option>
                  {uploaders.map((uploader) => (
                    <option key={uploader.id} value={uploader.id}>{uploader.username}</option>
                  ))}
                </select>
              </label>
              <label className="archive-filter" htmlFor="archive-date">
                <span>Date</span>
                <select id="archive-date" value={sort} onChange={changeSort} disabled={isRefreshing}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              className={`round-btn archive-refresh-button${isRefreshing ? ' is-refreshing' : ''}`}
              onClick={refreshArchive}
              disabled={isRefreshing}
              aria-label="Refresh archive"
              title="Refresh archive"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 7v5h-5M4 17v-5h5" />
                <path d="M5.6 9a7 7 0 0 1 11.5-2L20 12M4 12l2.9 5a7 7 0 0 0 11.5-2" />
              </svg>
            </button>
          </div>
          {uploadersLoadState === 'error' && loadState !== 'error' && (
            <p role="alert">Opplasterfilteret kunne ikke lastes. Prøv igjen senere.</p>
          )}
          <div className="grid grid-archive">
            {interactionsError && (
              <p className="archive-interaction-error archive-grid-message" role="alert">
                {interactionsError}
              </p>
            )}
            {loadState === 'loading' && (
              <div className="archive-loading-indicator" role="status" aria-live="polite">
                <img src="/CAL_sprites/mew_LOADING.gif" alt="Mew" />
                <span>Please hold, Mew is fetching some stuff :3</span>
              </div>
            )}
            {loadState === 'error' && (
              <div className="archive-empty-state" role="alert">
                <img src="/sprites/psyduck.png" alt="Psyduck" />
                <p>Næmmen? Her va det tomt</p>
                <p className="archive-empty-state-note">Archive is busy. Try again later</p>
              </div>
            )}
            {loadState === 'loaded' && issues.length === 0 && (
              <div className="archive-empty-state" role="status">
                <img src="/sprites/psyduck.png" alt="Psyduck" />
                <p>Næmmen? Her va det tomt</p>
              </div>
            )}
            {loadState === 'loaded' && visibleIssues.map((i, index) => (
              <article key={i.id} className="card">
                <button
                  type="button"
                  className="image-trigger"
                  aria-label={`Enlarge ${i.username}'s newspaper`}
                  onClick={(event) => openImage(event, index)}
                >
                  <img className="newspaper" src={i.image_url} alt={`${i.username}'s newspaper`} loading="lazy" decoding="async" />
                </button>
                <ArchiveAttribution issue={i} />
                <div className="archive-card-interactions">
                  <ArchiveReactionBar
                    photoId={i.id}
                    reactions={reactions}
                    user={user}
                    onToggle={toggleReaction}
                    onLoginRequired={setLoginPromptPhotoId}
                    pendingReactions={pendingReactions}
                    isReady={areInteractionsReady}
                    archiveGrid
                    onMore={(event) => openImage(event, index)}
                    after={(
                      <button
                        type="button"
                        className="archive-comment-count"
                        onClick={(event) => openImage(event, index)}
                        aria-label={`View ${commentCounts[i.id] ?? 0} comments on ${i.username}'s photo`}
                      >
                        <span aria-hidden="true">💬</span> {commentCounts[i.id] ?? 0}
                      </button>
                    )}
                  />
                  {loginPromptPhotoId === i.id && !user && (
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
                </div>
              </article>
            ))}
          </div>
        </div>
        {loadState === 'loaded' && issues.length > 0 && (
          <nav className="archive-pagination" aria-label="Archive pagination">
            {page > 1 && (
              <button type="button" className="btn" onClick={() => changePage(page - 1)}>
                Previous page
              </button>
            )}
            {canLoadMore && (
              <button
                type="button"
                className="btn"
                onClick={() => setVisibleCount((count) => Math.min(count + VISIBLE_INCREMENT, issues.length))}
              >
                Load more
              </button>
            )}
            {canLoadNextPage && (
              <button type="button" className="btn" onClick={() => changePage(page + 1)}>
                Next page
              </button>
            )}
            {(page > 1 || canLoadNextPage) && <span>Page {page}</span>}
          </nav>
        )}
      </Panel>

      {viewerIndex !== null && (
        <ImageCarousel
          slides={slides}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          variant="archive-image-viewer"
        />
      )}
    </>
  )
}
