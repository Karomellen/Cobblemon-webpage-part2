import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Hearts from './Hearts.jsx'
import StatusBar from './StatusBar.jsx'
import { SERVER_NAME, SERVER_PART, STATUS_ENABLED } from '../config.js'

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

  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ?? 'Cobblemon Part 2'
  }, [pathname])

  return (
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
          <span className="hud-part">{SERVER_PART}</span>
        </header>

        <main className="stage">
          <Outlet />
        </main>

        <footer className="footer">
          <p>Fan-made server. Not an official Minecraft, Pokémon or Cobblemon product.</p>
          <a href="https://pokemondb.net/sprites" className="btn" target="_blank" rel="noopener noreferrer">Pokémon sprites</a>
          <Link to="/?intro=replay" className="btn">Replay intro</Link>
          <img src="/images/snowman.svg" alt="" aria-hidden="true" className="footer-snowman" />
        </footer>
      </div>
    </MotionConfig>
  )
}
