import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { Link } from 'react-router-dom'
import Panel from '../components/Panel.jsx'
import ProfileCards from '../components/ProfileCards.jsx'
import CalendarReactions from '../components/CalendarReactions.jsx'
import { spriteSrc } from '../sprites.js'
import { CHRISTMAS_CALENDAR } from '../data/christmasCalendar.js'
import useMobileSwipe from '../hooks/useMobileSwipe.js'
import { calendarStorageKey, getCalendarWrap, isCalendarDayAvailable, readOpenedCalendarDays } from '../lib/calendar-doors.js'

const API = import.meta.env.VITE_API_BASE ?? ''
const ORDINAL_SUFFIXES = ['th', 'st', 'nd', 'rd']
const SERVER_OPENING_AT = Date.parse('2026-12-01T21:00:00+01:00')

function getSecondsUntilOpening() {
  return Math.max(0, Math.floor((SERVER_OPENING_AT - Date.now()) / 1000))
}

function ServerCountdown() {
  const [secondsRemaining, setSecondsRemaining] = useState(getSecondsUntilOpening)

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsRemaining(getSecondsUntilOpening())
    }, 1000)
    return () => window.clearInterval(interval)
  }, [])

  const hours = Math.floor(secondsRemaining / 3600)
  const minutes = Math.floor((secondsRemaining % 3600) / 60)
  const seconds = secondsRemaining % 60

  return (
    <p className="server-countdown" role="timer" aria-label="Server opening countdown">
      Server opening in: {hours} hour, {minutes} min, {seconds} sec
    </p>
  )
}

function getOrdinal(day) {
  const suffix = day % 100 >= 11 && day % 100 <= 13
    ? 'th'
    : ORDINAL_SUFFIXES[day % 10] || ORDINAL_SUFFIXES[0]
  return `${day}${suffix} December`
}

const EXPLORE = [
  {
    to: '/announcements',
    title: 'Announcements',
    text: 'Fresh news from the village, served warm!',
    sprite: 'chatot',
    spriteUrl: 'https://img.pokemondb.net/sprites/black-white/anim/normal/chatot.gif',
    spriteHref: 'https://pokemondb.net/pokedex/chatot',
    spriteAlt: 'Chatot',
  },
  {
    to: '/archive',
    title: 'Archive',
    text: 'Our beautiful memories together',
    sprite: 'smeargle',
    spriteUrl: 'https://img.pokemondb.net/sprites/black-white/anim/normal/smeargle.gif',
    spriteHref: 'https://pokemondb.net/pokedex/smeargle',
    spriteAlt: 'Smeargle',
  },
  {
    to: '/rules',
    title: 'Rules',
    text: 'Read these before you start your adventure!',
    sprite: 'mew',
    spriteUrl: '/CAL_sprites/mew_LOADING.gif',
    spriteHref: 'https://pokemondb.net/pokedex/mew',
    spriteAlt: 'Mew',
  },
  {
    to: '/support',
    title: 'Support',
    text: 'Stuck in the snow? Reach out and we\'ll dig you out!',
    sprite: 'chansey',
    spriteUrl: 'https://img.pokemondb.net/sprites/black-white/anim/normal/chansey.gif',
    spriteHref: 'https://pokemondb.net/pokedex/chansey',
    spriteAlt: 'Chansey',
  },
]

function loadOpenedDays(year, preview) {
  if (preview) return { days: new Set(), error: '' }
  try {
    return {
      days: readOpenedCalendarDays(window.localStorage, CHRISTMAS_CALENDAR.map(({ day }) => day), year),
      error: '',
    }
  } catch (error) {
    console.error('Could not read opened calendar gifts:', error)
    return { days: new Set(), error: 'Opened gifts could not be loaded from this browser.' }
  }
}

function Recap() {
  const slides = CHRISTMAS_CALENDAR
  const [step, setStep] = useState(0)
  const [today, setToday] = useState(() => new Date())
  const [discordAvatars, setDiscordAvatars] = useState({})
  const preview = import.meta.env.DEV
    && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    && new URLSearchParams(window.location.search).get('calendar-preview') === '1'
  const [opened, setOpened] = useState(() => loadOpenedDays(today.getFullYear(), preview))
  const [opening, setOpening] = useState(null)
  const [doorWiggles, setDoorWiggles] = useState(0)
  const giftRef = useRef(null)
  const dateRef = useRef(null)
  const timersRef = useRef([])
  const confettiCleanupRef = useRef(null)
  const selectedDay = slides[step].day

  useEffect(() => {
    setOpened(loadOpenedDays(today.getFullYear(), preview))
  }, [today.getFullYear(), preview])
  useEffect(() => () => {
    timersRef.current.forEach(window.clearTimeout)
    timersRef.current = []
    confettiCleanupRef.current?.()
  }, [selectedDay])
  useEffect(() => {
    const controller = new AbortController()

    fetch(`${API}/api/calendar/avatars`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Calendar avatars are unavailable.')
        return response.json()
      })
      .then((data) => {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('Calendar avatar response is invalid.')
        }
        setDiscordAvatars(data)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') console.error('Could not load calendar avatars:', error.message)
      })

    return () => controller.abort()
  }, [])
  useEffect(() => {
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timeout = window.setTimeout(() => setToday(new Date()), nextMidnight.getTime() - now.getTime())
    return () => window.clearTimeout(timeout)
  }, [today])
  const availableSlides = slides.length
  const honorees = [{ name: slides[step].person }, ...(slides[step].additionalHonorees || [])]
  const avatarData = slides[step].discordAvatar || discordAvatars[selectedDay]
  const avatars = Array.isArray(avatarData) ? avatarData : [avatarData]
  const canOpen = preview || isCalendarDayAvailable(selectedDay, today)
  const isOpened = canOpen && opened.days.has(selectedDay)
  const isOpening = opening?.day === selectedDay
  const showReveal = isOpened && (!isOpening || opening.revealing)
  const filled = step + 1
  const go = (difference) => {
    const next = Math.max(0, Math.min(step + difference, availableSlides - 1))
    if (next === step) return
    setOpening(null)
    setDoorWiggles(0)
    setStep(next)
  }
  const swipeHandlers = useMobileSwipe(go, { swipeFrom: '.calendar-gift' })
  const schedule = (callback, delay) => {
    timersRef.current.push(window.setTimeout(callback, delay))
  }
  const burstConfetti = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const gift = giftRef.current
    if (!gift) return
    const bounds = gift.getBoundingClientRect()
    const mobile = window.matchMedia('(max-width: 480px)').matches
    const canvas = document.createElement('canvas')
    Object.assign(canvas.style, {
      position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '50', pointerEvents: 'none',
    })
    canvas.setAttribute('aria-hidden', 'true')
    document.body.appendChild(canvas)
    const shoot = confetti.create(canvas, { resize: true, useWorker: false })
    const cleanup = () => {
      shoot.reset()
      canvas.remove()
      if (confettiCleanupRef.current === cleanup) confettiCleanupRef.current = null
    }
    confettiCleanupRef.current = cleanup
    const options = {
      origin: { x: (bounds.left + bounds.width / 2) / window.innerWidth, y: (bounds.top + bounds.height / 2) / window.innerHeight },
      colors: ['#ffc94a', '#f59e2b', '#d63b3b', '#fffbea', '#3b2a1a'],
      shapes: ['square'],
      spread: 85,
      startVelocity: mobile ? 24 : 32,
      scalar: mobile ? 0.65 : 0.9,
      ticks: 110,
    }
    const first = shoot({ ...options, particleCount: mobile ? 30 : 60 })
    schedule(() => {
      const second = shoot({ ...options, particleCount: mobile ? 12 : 24, spread: 55 })
      Promise.all([first, second]).then(cleanup, (error) => {
        console.error('Could not finish calendar confetti:', error)
        cleanup()
      })
    }, 200)
  }
  const openSelectedDay = () => {
    if (isOpening || isOpened) return
    if (!preview && !isCalendarDayAvailable(selectedDay, new Date())) {
      setDoorWiggles((count) => count + 1)
      if (window.matchMedia('(max-width: 480px)').matches && typeof navigator.vibrate === 'function') {
        navigator.vibrate(20)
      }
      return
    }
    let error = ''
    if (!preview) {
      try {
        window.localStorage.setItem(calendarStorageKey(selectedDay, new Date().getFullYear()), 'true')
      } catch (storageError) {
        console.error('Could not save opened calendar gift:', storageError)
        error = 'This gift could not be saved in your browser and may close again on refresh.'
      }
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const doorHadFocus = document.activeElement === giftRef.current
    setOpened((current) => ({ days: new Set(current.days).add(selectedDay), error }))
    setOpening({ day: selectedDay, revealing: reduced, reduced })
    if (window.matchMedia('(max-width: 480px)').matches && typeof navigator.vibrate === 'function') {
      navigator.vibrate(30)
    }
    if (reduced) {
      if (doorHadFocus) window.requestAnimationFrame(() => dateRef.current?.focus({ preventScroll: true }))
      schedule(() => setOpening(null), 300)
    } else {
      schedule(() => {
        burstConfetti()
        setOpening({ day: selectedDay, revealing: true, reduced: false })
      }, 1000)
      schedule(() => {
        const shouldFocus = document.activeElement === giftRef.current
        setOpening(null)
        if (shouldFocus) window.requestAnimationFrame(() => dateRef.current?.focus({ preventScroll: true }))
      }, 2050)
    }
  }
  const spriteUrl = slides[step].sprite.toLowerCase()
  const hasPokemonSparkles = !spriteUrl.includes('.gif')
  const isPngSprite = spriteUrl.includes('.png')
  const pokemonSprite = (
    <img
      src={slides[step].sprite}
      alt={slides[step].pokemon}
      aria-describedby={slides[step].artCredit ? `calendar-art-credit-${selectedDay}` : undefined}
      className={`calendar-sprite${isPngSprite ? ' calendar-sprite-png' : ''}${slides[step].spriteCrop === 'right' ? ' calendar-sprite-crop-right' : ''}${slides[step].floatingSprite ? ' calendar-sprite-duo' : ''}`}
      width="112"
      height="112"
    />
  )

  const labelDays = [...new Set([
    1,
    selectedDay,
  ].filter((day) => day > 0))]

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          className="ghost"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.1 }}
          transition={{ duration: 0.25 }}
        >
          {selectedDay}
        </motion.div>
      </AnimatePresence>

      <h2>Christmas Calendar</h2>
      <p>One new celebration appears each day in December.</p>
      <div className="recap-body">
        <button
          className="round-btn"
          onClick={() => go(-1)}
          aria-label="Previous day"
          disabled={step === 0}
        >{'\u25C0'}</button>
        <motion.div key={step} className="quote" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} {...swipeHandlers}>
          <div ref={dateRef} tabIndex={-1} className={`calendar-date${showReveal ? '' : ' is-closed'}`}>
            <strong>{getOrdinal(selectedDay)}</strong>
            <span className={`calendar-pokemon-name${slides[step].floatingSprite && showReveal ? ' is-duo' : ''}`}>{showReveal ? slides[step].pokemon : 'Mystery gift'}</span>
          </div>
          <div className={`calendar-gift-stage${isOpening ? ' is-opening' : ''}${isOpening && opening.revealing ? ' is-revealing' : ''}`}>
            {showReveal && (
              <>
                <div className="calendar-content">
                  <div className="calendar-text-column">
                    <div className="calendar-message">
                      <span className="calendar-avatars">
                        {honorees.map(({ name }, index) => avatars[index] ? (
                          <img
                            key={name}
                            className="calendar-avatar"
                            src={avatars[index]}
                            alt={`${name}'s Discord profile`}
                          />
                        ) : (
                          <span
                            key={name}
                            className="calendar-avatar calendar-avatar-placeholder"
                            role="img"
                            aria-label={`Discord profile picture placeholder for ${name}`}
                          />
                        ))}
                      </span>
                      <span className="calendar-honoree-text">
                        <span>In honor of <strong>{honorees.map(({ name }) => name).join(' and ')}</strong>.</span>
                        <span>{slides[step].text}</span>
                      </span>
                    </div>
                    <CalendarReactions day={selectedDay} isVisible />
                  </div>
                  <div className={`calendar-pokemon${slides[step].artCredit ? ' has-art-credit' : ''}`}>
                    <span className={`calendar-pokemon-art${hasPokemonSparkles ? ' has-sparkles' : ''}${slides[step].floatingSprite ? ' is-floating' : ''}`}>
                      {slides[step].pokemonUrl
                        ? <a href={slides[step].pokemonUrl} target="_blank" rel="noopener noreferrer">{pokemonSprite}</a>
                        : pokemonSprite}
                    </span>
                    {slides[step].artCredit && (
                      <a
                        id={`calendar-art-credit-${selectedDay}`}
                        className="calendar-art-credit"
                        href={slides[step].artCredit.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >art by {slides[step].artCredit.name}</a>
                    )}
                  </div>
                </div>
              </>
            )}
            {(!isOpened || (isOpening && !opening.reduced)) && (
              <button
                ref={giftRef}
                type="button"
                className={`calendar-gift${canOpen ? ' is-ready' : ' is-locked'}${isOpening ? ' is-opening' : ''}`}
                style={{ '--calendar-wrap': `url("${getCalendarWrap(selectedDay)}")` }}
                onClick={openSelectedDay}
                aria-label={canOpen ? `Open the ${getOrdinal(selectedDay)} gift` : `Locked until ${getOrdinal(selectedDay)}`}
                aria-disabled={!canOpen || isOpening}
              >
                <span className="calendar-veil calendar-veil-first" aria-hidden="true" />
                <span className="calendar-veil calendar-veil-second" aria-hidden="true" />
                <span key={doorWiggles} className={`calendar-ribbon-decoration${!canOpen && doorWiggles ? ' is-wiggling' : ''}`} aria-hidden="true">
                  <span className="calendar-ribbon calendar-ribbon-first" />
                  <span className="calendar-ribbon calendar-ribbon-second" />
                  <img className="calendar-bow" src="/CAL_sprites/pixel-bow.svg" alt="" />
                </span>
                {canOpen && (
                  <>
                    <span className="calendar-door-snow snow-one" aria-hidden="true">✦</span>
                    <span className="calendar-door-snow snow-two" aria-hidden="true">✦</span>
                    <span className="calendar-door-snow snow-three" aria-hidden="true">✦</span>
                  </>
                )}
                <span className="calendar-gift-label">{canOpen ? 'Tap to open!' : `Opens ${getOrdinal(selectedDay)}`}</span>
              </button>
            )}
          </div>
          {opened.error && <p className="archive-interaction-error" role="alert">{opened.error}</p>}
        </motion.div>
        <button
          className="round-btn"
          onClick={() => go(1)}
          aria-label="Next day"
          disabled={step >= availableSlides - 1}
        >{'\u25B6'}</button>
      </div>

      <div className="progress" aria-hidden="true">
        {Array.from({ length: availableSlides }, (_, i) => (
          <span key={i} className={i < filled ? 'on' : ''} />
        ))}
      </div>
      <div className="steps">
        {labelDays.map((day) => (
          <button
            key={day}
            className={day === selectedDay ? 'active' : ''}
            onClick={() => { if (day !== selectedDay) { setOpening(null); setDoorWiggles(0); setStep(day - 1) } }}
            aria-pressed={day === selectedDay}
          >
            {`${day} Dec`}
          </button>
        ))}
      </div>
    </>
  )
}

export default function Landing() {
  return (
    <>
      <Panel sprite="mudkip" count={3} className="hero">
        <ServerCountdown />
        <div className="hero-screen">
          <h1 className="mega">
            <span>A VERY</span>
            <span>COBBLEMON</span>
            <span>CHRISTMAS</span>
          </h1>
          <motion.img
            className="hero-pika"
            src="/sprites/pikachu.png"
            alt="Pikachu"
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.img
            className="hero-rowlet"
            src="/sprites/rowlet.png"
            alt="Rowlet"
            animate={{ rotate: [-6, 6, -6] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div className="lead">
          <h2>Welcome to the Christmas Cobblemon Server! 🎄</h2>
          <p>Before Hardcore SMP Season 2, we're slowing down for a cozy December. Snow covers the world and Pokémon roam the frosty land.</p>
          <p>Together we're building a Christmas village. Open a bakery, run a Pokémon daycare or set up a cocoa shop, with hundreds of furniture pieces, lights and festive blocks to make your home your own.</p>
          <p>Every village needs residents. Catch Pokémon, trade with friends and fill the village with life.</p>
        </div>
        <div className="row">
          <Link to="/rules" className="btn primary">Read the rules</Link>
          <Link to="/announcements" className="btn">Announcements</Link>
        </div>
      </Panel>

      <Panel tone="yellow" sprite="furret" count={3} className="recap">
        <Recap />
      </Panel>

      <Panel sprite="rowlet" className="explore-panel">
        <h2 className="title-lg">Explore</h2>
        <div className="inset grid">
          {EXPLORE.map((e) => {
            const image = (
              <img
                src={e.spriteUrl ?? spriteSrc(e.sprite)}
                alt={e.spriteAlt ?? `${e.title} Pokémon sprite`}
              />
            )
            const mascot = e.spriteHref ? (
              <a className="explore-mascot-link" href={e.spriteHref} target="_blank" rel="noopener noreferrer">
                {image}
              </a>
            ) : image
            const cardText = (
              <>
                <h3>{e.title}</h3>
                <p>{e.text}</p>
              </>
            )

            return (
              <motion.div key={e.to} whileHover={{ y: -6 }} whileTap={{ scale: 0.97 }}>
                {e.spriteHref ? (
                  <div className="card explore explore-with-mascot-link">
                    {mascot}
                    {cardText}
                    <Link to={e.to} className="explore-card-link" aria-label={`${e.title}: ${e.text}`} />
                  </div>
                ) : (
                  <Link to={e.to} className="card explore">
                    {mascot}
                    {cardText}
                  </Link>
                )}
              </motion.div>
            )
          })}
        </div>
      </Panel>

      <Panel sprite="oshawott" className="team home-team team-centered">
        <div className="team-head">
          <h2 className="title-lg">Need help?</h2>
          <p className="kicker">Need support? Wondering how long to boil an egg?</p>
        </div>
        <ProfileCards />
      </Panel>
    </>
  )
}
