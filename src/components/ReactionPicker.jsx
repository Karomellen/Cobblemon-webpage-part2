import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import ReactionButton from './ReactionButton.jsx'
import { EMOTES, usedReactionEmotes } from '../lib/reaction-emotes.js'

const PickerContext = createContext(null)

export function ReactionPickerProvider({ children }) {
  const [openPicker, setOpenPicker] = useState(null)
  return <PickerContext.Provider value={{ openPicker, setOpenPicker }}>{children}</PickerContext.Provider>
}

export default function ReactionPicker({
  label, reactions, user, onToggle, onLoginRequired, pendingReactions, keyPrefix, disabled, after,
}) {
  const { openPicker, setOpenPicker } = useContext(PickerContext)
  const id = useId()
  const panelId = `${id}-panel`
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const isOpen = openPicker === id

  useEffect(() => {
    if (!isOpen) return undefined
    const handleOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) {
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
      <div className="archive-reactions" role="group" aria-label={label}>
        {reactions.length > 0 && (
          <div className="reaction-chip-list">
            {usedReactionEmotes(reactions).map((emote) => {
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
          >
            <span className="reaction-add-icon" aria-hidden="true" />
          </button>
          <span className="reaction-tooltip" role="tooltip">Add reaction</span>
        </span>
        {after}
      </div>
      {isOpen && (
        <div id={panelId} className="reaction-picker-panel" role="group" aria-label="Choose a reaction">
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
                <img src={emote.src} alt="" loading="lazy" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
