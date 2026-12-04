import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ReactionButton, { reactionTooltipHandlers } from './ReactionButton.jsx'
import { EMOTES, calendarReactionEmotes, usedReactionEmotes } from '../lib/reaction-emotes.js'

const PickerContext = createContext(null)

export function ReactionPickerProvider({ children }) {
  const [openPicker, setOpenPicker] = useState(null)
  return <PickerContext.Provider value={{ openPicker, setOpenPicker }}>{children}</PickerContext.Provider>
}

export default function ReactionPicker({
  label, reactions, user, onToggle, onLoginRequired, pendingReactions, keyPrefix, disabled, after, calendar = false,
}) {
  const { openPicker, setOpenPicker } = useContext(PickerContext)
  const id = useId()
  const panelId = `${id}-panel`
  const rootRef = useRef(null)
  const rowRef = useRef(null)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const isOpen = openPicker === id
  const { visible: displayedEmotes, hiddenCount } = calendar
    ? calendarReactionEmotes(reactions, expanded)
    : { visible: usedReactionEmotes(reactions), hiddenCount: 0 }

  useLayoutEffect(() => {
    if (!isOpen) return undefined

    const positionPanel = () => {
      const button = buttonRef.current
      const root = rootRef.current
      const panel = panelRef.current
      if (!button || !root || !panel) return
      const viewport = window.visualViewport
      const viewportLeft = viewport?.offsetLeft || 0
      const viewportTop = viewport?.offsetTop || 0
      const viewportWidth = viewport?.width || document.documentElement.clientWidth
      const viewportHeight = viewport?.height || window.innerHeight
      const bounds = button.getBoundingClientRect()
      const rootBounds = root.getBoundingClientRect()
      const rowBounds = rowRef.current.getBoundingClientRect()
      const margin = 8
      const gap = 6
      if (bounds.bottom <= viewportTop || bounds.top >= viewportTop + viewportHeight) {
        setOpenPicker((current) => current === id ? null : current)
        return
      }

      const mobile = window.matchMedia('(max-width: 480px)').matches
      const width = Math.min(
        viewportWidth - margin * 2,
        mobile ? Math.max(rootBounds.width + 24, 228) : Math.min(rootBounds.width, 300),
      )
      panel.style.width = `${width}px`
      panel.style.gridTemplateColumns = `repeat(${mobile ? 5 : width >= 280 ? 9 : 6}, minmax(0, 1fr))`
      panel.style.maxHeight = '240px'
      const desiredHeight = panel.getBoundingClientRect().height
      const anchorBounds = calendar ? rowBounds : bounds
      const below = Math.max(0, viewportTop + viewportHeight - anchorBounds.bottom - gap - margin)
      const above = Math.max(0, anchorBounds.top - viewportTop - gap - margin)
      const placeAbove = calendar ? below < 54 && above > below : below < desiredHeight && above > below
      panel.style.maxHeight = `${Math.min(240, placeAbove ? above : below)}px`
      const height = panel.getBoundingClientRect().height
      panel.style.top = `${placeAbove ? anchorBounds.top - gap - height : anchorBounds.bottom + gap}px`
      panel.style.left = `${Math.max(viewportLeft + margin, Math.min(rootBounds.left, viewportLeft + viewportWidth - margin - width))}px`
      panel.style.visibility = 'visible'
    }

    const handleScroll = (event) => {
      if (!panelRef.current?.contains(event.target)) positionPanel()
    }
    positionPanel()
    const observer = new ResizeObserver(positionPanel)
    observer.observe(rowRef.current)
    document.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', positionPanel)
    window.visualViewport?.addEventListener('resize', positionPanel)
    window.visualViewport?.addEventListener('scroll', positionPanel)
    return () => {
      document.removeEventListener('scroll', handleScroll, true)
      observer.disconnect()
      window.removeEventListener('resize', positionPanel)
      window.visualViewport?.removeEventListener('resize', positionPanel)
      window.visualViewport?.removeEventListener('scroll', positionPanel)
    }
  }, [calendar, id, isOpen, setOpenPicker])

  useEffect(() => {
    if (!isOpen) return undefined
    const handleOutside = (event) => {
      if (!rootRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpenPicker((current) => current === id ? null : current)
      }
    }
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpenPicker(null)
      buttonRef.current?.focus()
    }
    document.addEventListener('click', handleOutside)
    document.addEventListener('keydown', handleEscape, true)
    return () => {
      document.removeEventListener('click', handleOutside)
      document.removeEventListener('keydown', handleEscape, true)
    }
  }, [id, isOpen, setOpenPicker])

  useEffect(() => () => {
    setOpenPicker((current) => current === id ? null : current)
  }, [id, setOpenPicker])

  useEffect(() => {
    if (isOpen && (!user || disabled)) setOpenPicker(null)
  }, [isOpen, user, disabled, setOpenPicker])

  const handleOpen = () => {
    if (!user) {
      onLoginRequired()
      return
    }
    setOpenPicker(isOpen ? null : id)
  }

  return (
    <div ref={rootRef} className={`reaction-picker${isOpen ? ' is-open' : ''}`}>
      <div ref={rowRef} className="archive-reactions" role="group" aria-label={label}>
        {reactions.length > 0 && (
          <div className="reaction-chip-list">
            {displayedEmotes.map((emote) => {
              const matching = reactions.filter((reaction) => reaction.type === emote.id)
              const isActive = Boolean(user && matching.some((reaction) => reaction.user_id === user.id))
              return (
                <ReactionButton
                  key={emote.id}
                  emoji={emote.emoji}
                  src={emote.src}
                  label={emote.label}
                  count={matching.length}
                  people={matching.map((reaction) => reaction.discord_name)}
                  isActive={isActive}
                  isPending={pendingReactions.has(`${keyPrefix}:${emote.id}`)}
                  disabled={disabled}
                  onClick={() => (user ? onToggle(emote.id) : onLoginRequired())}
                />
              )
            })}
            {hiddenCount > 0 && (
              <button
                type="button"
                className="archive-reaction-button reaction-more"
                aria-label={`Show ${hiddenCount} more reactions`}
                onClick={() => setExpanded(true)}
              >+{hiddenCount}</button>
            )}
          </div>
        )}
        <span className="reaction-button-wrap">
          <button
            ref={buttonRef}
            type="button"
            className={`archive-reaction-button reaction-add${isOpen ? ' is-active' : ''}`}
            aria-label="Add reaction"
            aria-expanded={isOpen}
            aria-controls={panelId}
            disabled={disabled}
            onClick={handleOpen}
            {...reactionTooltipHandlers}
          >
            <span className="reaction-add-icon" aria-hidden="true" />
          </button>
          <span className="reaction-tooltip" role="tooltip">Add reaction</span>
        </span>
        {after}
      </div>
      {isOpen && createPortal(
        <div ref={panelRef} id={panelId} className="reaction-picker-panel" role="group" aria-label="Choose a reaction">
          {EMOTES.map((emote) => {
            const isActive = reactions.some((reaction) => reaction.type === emote.id && reaction.user_id === user?.id)
            return (
              <button
                key={emote.id}
                type="button"
                className={`reaction-picker-emote${isActive ? ' is-active' : ''}`}
                aria-label={emote.label}
                aria-pressed={isActive}
                disabled={pendingReactions.has(`${keyPrefix}:${emote.id}`)}
                onClick={() => {
                  if (!isActive) onToggle(emote.id)
                  setOpenPicker(null)
                  buttonRef.current?.focus()
                }}
              >
                {emote.src
                  ? <img src={emote.src} alt="" loading="lazy" />
                  : <span aria-hidden="true">{emote.emoji}</span>}
              </button>
            )
          })}
        </div>,
        rootRef.current?.closest('[role="dialog"]') || document.body,
      )}
    </div>
  )
}
