import { useEffect, useRef, useState } from 'react'
import { useDiscordAuth } from './DiscordAuthContext.jsx'
import ReactionButton from './ReactionButton.jsx'
import { addDiscordNamesToReactions, getDiscordDisplayName } from '../lib/reaction-profiles.js'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const REACTION_TYPES = [
  { type: 'sparkles', emoji: '✨', label: 'Sparkles' },
  { type: 'heart', emoji: '❤️', label: 'Heart' },
  { type: 'hundred', emoji: '💯', label: '100' },
  { type: 'pleading', emoji: '🥹', label: 'Pleading face' },
]

export default function CalendarReactions({ day, isVisible }) {
  const { user, signInWithDiscord } = useDiscordAuth()
  const [reactions, setReactions] = useState([])
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState('')
  const [loginPromptDay, setLoginPromptDay] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [isLoginPending, setIsLoginPending] = useState(false)
  const [pendingReactions, setPendingReactions] = useState(new Set())
  const pendingReactionKeysRef = useRef(new Set())

  useEffect(() => {
    let active = true
    setIsReady(false)
    setError('')
    if (!supabase) {
      setError(supabaseConfigError)
      return () => { active = false }
    }

    supabase
      .from('calendar_reactions')
      .select('day, user_id, type')
      .then(async ({ data, error: resultError }) => {
        if (resultError) throw resultError
        if (!Array.isArray(data)) throw new Error('Calendar reaction response is invalid.')
        const reactionsWithNames = await addDiscordNamesToReactions(data)
        if (active) {
          setReactions(reactionsWithNames)
          setIsReady(true)
        }
      })
      .catch((loadError) => {
        if (active) {
          console.error('Could not load calendar reactions:', loadError.message)
          setError('Calendar reactions are unavailable right now.')
        }
      })

    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    setLoginPromptDay(null)
    setLoginError('')
  }, [day])

  useEffect(() => {
    if (user) {
      setLoginPromptDay(null)
      setLoginError('')
    }
  }, [user])

  const handleLogin = async () => {
    setLoginError('')
    setIsLoginPending(true)
    try {
      await signInWithDiscord()
    } catch (loginRequestError) {
      setLoginError(loginRequestError.message)
      setIsLoginPending(false)
    }
  }

  const requestLogin = () => {
    setLoginPromptDay(day)
    setLoginError('')
  }

  const toggleReaction = async (type) => {
    if (!user || !supabase || !isReady) return

    const key = `${day}:${type}`
    if (pendingReactionKeysRef.current.has(key)) return
    pendingReactionKeysRef.current.add(key)
    setPendingReactions(new Set(pendingReactionKeysRef.current))

    const existing = reactions.find((reaction) => (
      reaction.day === day
      && reaction.type === type
      && reaction.user_id === user.id
    ))
    if (existing) {
      setReactions((current) => current.filter((reaction) => (
        !(reaction.day === day && reaction.type === type && reaction.user_id === user.id)
      )))
    } else {
      setReactions((current) => [...current, {
        day,
        user_id: user.id,
        type,
        discord_name: getDiscordDisplayName(user),
      }])
    }

    try {
      const result = existing
        ? await supabase
          .from('calendar_reactions')
          .delete()
          .eq('day', day)
          .eq('user_id', user.id)
          .eq('type', type)
        : await supabase
          .from('calendar_reactions')
          .insert({ day, user_id: user.id, type })
      if (result.error) throw result.error
      setError('')
    } catch (saveError) {
      console.error('Could not update calendar reaction:', saveError.message)
      setReactions((current) => {
        const hasReaction = current.some((reaction) => (
          reaction.day === day
          && reaction.type === type
          && reaction.user_id === user.id
        ))
        if (existing && !hasReaction) return [...current, existing]
        if (!existing && hasReaction) {
          return current.filter((reaction) => (
            !(reaction.day === day && reaction.type === type && reaction.user_id === user.id)
          ))
        }
        return current
      })
      setError('Your reaction could not be saved. Please try again.')
    } finally {
      pendingReactionKeysRef.current.delete(key)
      setPendingReactions(new Set(pendingReactionKeysRef.current))
    }
  }

  if (!isVisible) return null

  return (
    <div className="calendar-reaction-section">
      <div className="archive-reactions" role="group" aria-label={`Reactions for December ${day}`}>
        {REACTION_TYPES.map(({ type, emoji, label }) => {
          const count = reactions.filter((reaction) => reaction.day === day && reaction.type === type).length
          const isActive = Boolean(user && reactions.some((reaction) => (
            reaction.day === day && reaction.type === type && reaction.user_id === user.id
          )))
          const isPending = pendingReactions.has(`${day}:${type}`)

          return (
            <ReactionButton
              key={type}
              emoji={emoji}
              label={label}
              count={count}
              people={reactions
                .filter((reaction) => reaction.day === day && reaction.type === type)
                .map((reaction) => reaction.discord_name)}
              isActive={isActive}
              isPending={isPending}
              disabled={!supabase || (Boolean(user) && !isReady)}
              onClick={() => (user ? toggleReaction(type) : requestLogin())}
            />
          )
        })}
      </div>
      {loginPromptDay === day && !user && (
        <div className="archive-login-prompt" role="status">
          <span>Log in with Discord to react!</span>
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
      {error && <p className="archive-interaction-error" role="alert">{error}</p>}
    </div>
  )
}
