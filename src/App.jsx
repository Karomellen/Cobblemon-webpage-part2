import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Intro from './components/Intro.jsx'
import Layout from './components/Layout.jsx'
import Snowfall from './components/Snowfall.jsx'
import Landing from './pages/Landing.jsx'
import Announcements from './pages/Announcements.jsx'
import Archive from './pages/Archive.jsx'
import Rules from './pages/Rules.jsx'
import Support from './pages/Support.jsx'
import Installation from './pages/Installation.jsx'

const INTRO_SEEN_KEY = 'cobblemon-intro-seen'

function isPokemonSprite(image) {
  const sources = [image.currentSrc, image.getAttribute('src'), image.src]
  return sources.some((source) => /(?:pokemondb\.net\/sprites\/|\/(?:cal_)?sprites\/)/i.test(source || ''))
}

function getPokemonName(image) {
  const alt = image.alt.trim()
  if (alt) return alt.replace(/\s+Pok[eé]mon sprite.*$/i, '')
  const filename = (image.getAttribute('src') || image.currentSrc || image.src || '').split('/').pop() || 'Pokémon'
  return filename
    .replace(/\.(gif|png|jpe?g|webp)(?:\?.*)?$/i, '')
    .replace(/[_-](loading|f)$/i, '')
    .replace(/[_-]+/g, ' ')
}

function hasSeenIntro() {
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) === 'true'
  } catch (error) {
    console.warn('Could not read intro preference:', error)
    return false
  }
}

function markIntroSeen() {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, 'true')
  } catch (error) {
    console.warn('Could not save intro preference:', error)
  }
}

export default function App() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const replayIntro = new URLSearchParams(search).get('intro') === 'replay'

  const [introDone, setIntroDone] = useState(hasSeenIntro)

  useEffect(() => {
    const bounceHandlers = new WeakMap()

    const markPokemonImage = (image) => {
      if (!(image instanceof HTMLImageElement) || !isPokemonSprite(image)) return
      image.classList.add('pokemon-clickable')
      if (image.closest('a, button, [aria-hidden="true"]')) return
      image.tabIndex = 0
      image.setAttribute('role', 'button')
      image.setAttribute('aria-label', `Bounce ${getPokemonName(image)}`)
    }

    const markPokemonImages = (node) => {
      if (!(node instanceof Element)) return
      if (node.matches('img')) markPokemonImage(node)
      node.querySelectorAll('img').forEach(markPokemonImage)
    }

    const bouncePokemon = (image) => {
      const previousHandler = bounceHandlers.get(image)
      if (previousHandler) image.removeEventListener('animationend', previousHandler)
      image.classList.remove('pokemon-click-bouncing')
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const currentScale = window.getComputedStyle(image).scale
      const [scaleX, scaleY = scaleX] = currentScale === 'none'
        ? [1, 1]
        : currentScale.split(/\s+/).map(Number)
      image.style.setProperty('--pokemon-click-scale-x', scaleX)
      image.style.setProperty('--pokemon-click-scale-y', scaleY)
      void image.offsetWidth
      image.classList.add('pokemon-click-bouncing')
      const finishBounce = (animationEvent) => {
        if (animationEvent.animationName !== 'pokemon-click-bounce') return
        image.classList.remove('pokemon-click-bouncing')
        image.style.removeProperty('--pokemon-click-scale-x')
        image.style.removeProperty('--pokemon-click-scale-y')
        image.removeEventListener('animationend', finishBounce)
        bounceHandlers.delete(image)
      }
      bounceHandlers.set(image, finishBounce)
      image.addEventListener('animationend', finishBounce)
    }

    const handleClick = (event) => {
      if (!(event.target instanceof Element)) return
      const image = event.target.closest('img')
        || event.target.closest('a')?.querySelector('img')
      if (image && isPokemonSprite(image)) bouncePokemon(image)
    }

    const handleKeyDown = (event) => {
      if (!['Enter', ' '].includes(event.key)) return
      const image = event.target
      if (!(image instanceof HTMLImageElement) || image.getAttribute('role') !== 'button') return
      event.preventDefault()
      bouncePokemon(image)
    }

    markPokemonImages(document.body)
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes') {
          markPokemonImages(mutation.target)
        } else {
          mutation.addedNodes.forEach(markPokemonImages)
        }
      })
    })
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['src'],
      childList: true,
      subtree: true,
    })
    document.addEventListener('click', handleClick)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      observer.disconnect()
      document.removeEventListener('click', handleClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const finishIntro = () => {
    markIntroSeen()
    setIntroDone(true)
    if (pathname === '/' || replayIntro) navigate('/home', { replace: true })
  }

  return (
    <>
      <Snowfall />
      <div className="app-content">
        {!introDone || replayIntro ? (
          <Intro onDone={finishIntro} />
        ) : (
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route element={<Layout />}>
              <Route path="/home" element={<Landing />} />
              <Route path="/announcements" element={<Announcements />} />
              <Route path="/archive" element={<Archive />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/support" element={<Support />} />
              <Route path="/install" element={<Installation />} />
            </Route>
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        )}
      </div>
    </>
  )
}
