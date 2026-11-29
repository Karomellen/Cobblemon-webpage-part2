import { useCallback, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Hearts from './Hearts.jsx'
import StatusBar from './StatusBar.jsx'
import AdminLoginModal from './AdminLoginModal.jsx'
import { AdminContext } from './AdminContext.jsx'
import { useDiscordAuth } from './DiscordAuthContext.jsx'
import FidgetPanel from './FidgetPanel.jsx'
import { SERVER_NAME, STATUS_ENABLED } from '../config.js'

const NAV = [
  { to: '/home', label: 'Home' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/archive', label: 'Archive' },
  { to: '/rules', label: 'Rules' },
  { to: '/support', label: 'Support' },
  { to: '/install', label: 'Install' },
]

const PAGE_TITLES = {
  '/home': 'Home | Cobblemon Part 2',
  '/announcements': 'Announcements | Cobblemon Part 2',
  '/archive': 'Archive | Cobblemon Part 2',
  '/rules': 'Rules | Cobblemon Part 2',
  '/support': 'Support | Cobblemon Part 2',
  '/install': 'Install | Cobblemon Part 2',
}

export default function Layout() {
  const { pathname } = useLocation()
  const {
    user: discordUser,
    isLoading: isDiscordAuthLoading,
    signInWithDiscord,
    signOut: signOutFromDiscord,
  } = useDiscordAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoginOpen, setIsLoginOpen] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [discordActionError, setDiscordActionError] = useState('')
  const [isDiscordActionPending, setIsDiscordActionPending] = useState(false)

  const discordName = discordUser?.user_metadata?.global_name
    || discordUser?.user_metadata?.full_name
    || discordUser?.user_metadata?.name
    || 'Discord user'
  const discordAvatar = discordUser?.user_metadata?.avatar_url

  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ?? 'Cobblemon Part 2'
  }, [pathname])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/admin/session', { credentials: 'include', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Admin session could not be checked.')
        return response.json()
      })
      .then((data) => {
        if (typeof data.isAdmin !== 'boolean') throw new Error('Admin session response is invalid.')
        setIsAdmin(data.isAdmin)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error(error.message)
          setIsAdmin(false)
        }
      })
    return () => controller.abort()
  }, [])

  const closeLogin = useCallback(() => {
    setIsLoginOpen(false)
    setLoginError('')
  }, [])

  const login = async (password) => {
    setIsLoggingIn(true)
    setLoginError('')
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Login failed.')
      setIsAdmin(true)
      closeLogin()
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setIsLoggingIn(false)
    }
  }

  const logout = async () => {
    setLogoutError('')
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) throw new Error('Could not log out. Please try again.')
      setIsAdmin(false)
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  const handleDiscordLogin = async () => {
    setDiscordActionError('')
    setIsDiscordActionPending(true)
    try {
      await signInWithDiscord()
    } catch (error) {
      setDiscordActionError(error.message)
      setIsDiscordActionPending(false)
    }
  }

  const handleDiscordLogout = async () => {
    setDiscordActionError('')
    setIsDiscordActionPending(true)
    try {
      await signOutFromDiscord()
    } catch (error) {
      setDiscordActionError(error.message)
    } finally {
      setIsDiscordActionPending(false)
    }
  }

  return (
    <AdminContext.Provider value={{ isAdmin }}>
      <MotionConfig reducedMotion="user">
        <div className="site">
          {STATUS_ENABLED && <StatusBar />}

          <header className="hud">
            <Link to="/home" className="hud-brand">
              <Hearts />
              <span>{SERVER_NAME}</span>
            </Link>
            <nav className="hud-nav" aria-label="Main">
              {NAV.map(({ to, label }) => (
                <NavLink key={to} to={to} className={({ isActive }) => `hud-link${isActive ? ' active' : ''}`}>
                  {label}
                </NavLink>
              ))}
            </nav>
            {discordUser ? (
              <div className="hud-discord-controls">
                <div className="hud-discord-profile">
                  {discordAvatar ? (
                    <img className="hud-discord-avatar" src={discordAvatar} alt="" />
                  ) : (
                    <span className="hud-discord-avatar hud-discord-avatar-placeholder" aria-hidden="true">
                      {discordName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hud-discord-name" title={discordName}>{discordName}</span>
                </div>
                <button
                  type="button"
                  className="btn small hud-discord-logout"
                  onClick={handleDiscordLogout}
                  disabled={isDiscordActionPending}
                >
                  Log out
                </button>
                <details className="hud-discord-mobile-menu">
                  <summary aria-label={`Account options for ${discordName}`}>
                    {discordAvatar ? (
                      <img className="hud-discord-avatar" src={discordAvatar} alt="" />
                    ) : (
                      <span className="hud-discord-avatar hud-discord-avatar-placeholder" aria-hidden="true">
                        {discordName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </summary>
                  <div className="hud-discord-mobile-popover">
                    <button
                      type="button"
                      className="btn small hud-discord-logout"
                      onClick={handleDiscordLogout}
                      disabled={isDiscordActionPending}
                    >
                      Log out
                    </button>
                  </div>
                </details>
              </div>
            ) : (
              <button
                type="button"
                className="btn small discord-auth-button"
                onClick={handleDiscordLogin}
                disabled={isDiscordAuthLoading || isDiscordActionPending}
              >
                Log in with Discord
              </button>
            )}
            {isAdmin && (
              <div className="hud-admin-controls">
                <span className="admin-mode-badge">Admin mode</span>
                <button type="button" className="btn small admin-logout" onClick={logout}>Log out</button>
              </div>
            )}
          </header>

          {discordActionError && <p className="discord-auth-error" role="alert">{discordActionError}</p>}
          {logoutError && <p className="admin-logout-error" role="alert">{logoutError}</p>}

          <main className="stage">
            <Outlet />
          </main>

          <footer className="footer">
            <p>Fan-made server. Not an official Minecraft, Pokémon or Cobblemon product.</p>
            <a href="https://pokemondb.net/sprites" className="btn" target="_blank" rel="noopener noreferrer">Pokémon sprites</a>
            <Link to="/?intro=replay" className="btn">Replay intro</Link>
            {!isAdmin && (
              <button
                type="button"
                className="footer-admin-link"
                onClick={() => {
                  setLoginError('')
                  setIsLoginOpen(true)
                }}
              >
                Admin
              </button>
            )}
            <img src="/images/snowman.svg" alt="" aria-hidden="true" className="footer-snowman" />
          </footer>
          {isLoginOpen && (
            <AdminLoginModal
              error={loginError}
              isSubmitting={isLoggingIn}
              onClose={closeLogin}
              onSubmit={login}
            />
          )}
          <FidgetPanel />
        </div>
      </MotionConfig>
    </AdminContext.Provider>
  )
}
