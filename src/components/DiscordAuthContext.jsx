import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigError } from '../lib/supabase.js'

const DiscordAuthContext = createContext(null)

export function DiscordAuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(supabase))
  const [isArchiveAdmin, setIsArchiveAdmin] = useState(false)
  const [adminCheckError, setAdminCheckError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false)
      return undefined
    }

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error
        if (active) {
          setUser(data.session?.user ?? null)
          setIsLoading(false)
        }
      })
      .catch((error) => {
        if (active) {
          console.error('Could not restore the Discord session:', error.message)
          setIsLoading(false)
        }
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true
    setIsArchiveAdmin(false)
    setAdminCheckError('')

    if (!user || !supabase) return () => { active = false }

    supabase.rpc('is_archive_admin')
      .then(({ data, error }) => {
        if (error) throw error
        if (active) setIsArchiveAdmin(data === true)
      })
      .catch((error) => {
        if (active) {
          console.error('Could not check Archive admin access:', error.message)
          setAdminCheckError('Archive admin access could not be checked.')
        }
      })

    return () => { active = false }
  }, [user?.id])

  const value = useMemo(() => ({
    user,
    isLoading,
    isArchiveAdmin,
    adminCheckError,
    configurationError: supabaseConfigError,
    signInWithDiscord: async () => {
      if (!supabase) throw new Error(supabaseConfigError)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: { redirectTo: window.location.href },
      })
      if (error) throw error
    },
    signOut: async () => {
      if (!supabase) throw new Error(supabaseConfigError)
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
  }), [user, isLoading, isArchiveAdmin, adminCheckError])

  return (
    <DiscordAuthContext.Provider value={value}>
      {children}
    </DiscordAuthContext.Provider>
  )
}

export function useDiscordAuth() {
  const context = useContext(DiscordAuthContext)
  if (!context) throw new Error('useDiscordAuth must be used within DiscordAuthProvider.')
  return context
}
