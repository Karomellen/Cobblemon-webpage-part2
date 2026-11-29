import { useEffect, useState } from 'react'
import { INTRO } from '../config.js'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function useTypewriter(text, active, speed = 70) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!active || count >= text.length) return
    const delay = prefersReducedMotion() ? 0 : speed
    const id = setTimeout(() => setCount((c) => c + 1), delay)
    return () => clearTimeout(id)
  }, [active, count, text, speed])

  return [text.slice(0, count), count >= text.length]
}

export default function Intro({ onDone }) {
  const [stage, setStage] = useState('ask')
  const [line1, done1] = useTypewriter(INTRO.line1, true)
  const [line2, done2] = useTypewriter(INTRO.line2, done1)

  useEffect(() => {
    if (stage !== 'achievement' || !prefersReducedMotion()) return
    const id = setTimeout(onDone, 2500)
    return () => clearTimeout(id)
  }, [stage, onDone])

  const onYes = () => setStage('achievement')

  return (
    <main className="intro">
      <div className="book">
        <img src="/images/minecraft-intro-page.png" alt="Minecraft-style welcome book page" />
        <div className="book-text">
          <p className="book-line1">
            {line1}
            <span className="cursor" aria-hidden="true" />
          </p>
          <p className="book-line2">{line2}</p>
        </div>
        {done2 && (
          <button className="yes" autoFocus onClick={onYes} disabled={stage !== 'ask'}>
            YUP!
          </button>
        )}
      </div>

      {stage === 'achievement' && (
        <div className="toast" role="status" onAnimationEnd={onDone}>
          <img src="/sprites/oshawott.png" alt="Oshawott" />
          <div>
            <p className="toast-title">A wild server appeared!</p>
            <p className="toast-sub">Gotta catch 'em all!</p>
          </div>
        </div>
      )}
    </main>
  )
}
