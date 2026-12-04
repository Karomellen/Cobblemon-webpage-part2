import { useEffect, useRef, useState } from 'react'
import ImageCarousel from '../components/ImageCarousel.jsx'
import Panel from '../components/Panel.jsx'

const SERVER_IP = 'woody-skyline.tun.ply.gg'
const STEP_FIVE_PASSWORD = 'EPLEMOST'

const STEPS = [
  { description: 'Find the big red button and download the modlist, silly!', src: '/Install-Steps/Step_1.png' },
  {
    description: 'You should now have a ZIP file! Open the Minecraft tab in CurseForge and click Import.',
    src: '/Install-Steps/Step_2.png',
  },
  {
    description: 'Click "Choose zip file" and select the file you just downloaded.',
    src: '/Install-Steps/Step_3.png',
  },
  {
    description: 'No scary files here! Choose all files NOT "CurseForge files only" then press play in Curseforge client :3',
    src: '/Install-Steps/step_4new.png',
  },
].map(({ description, src }, index) => ({
  number: index + 1,
  title: `Step ${index + 1}`,
  description,
  src,
  placeholderText: `Screenshot placeholder for step ${index + 1}`,
}))

const SKIN_STEPS = [
  { title: 'Visit Skindex', description: 'Head to Skindex to find or create a skin.', href: 'https://www.minecraftskins.com/' },
  { title: 'Open Editor', description: 'Click Editor and upload your current skin.' },
  { title: 'Paint Skin', description: 'Use the brush and color tools to make it yours.' },
  { title: 'Upload Skin', description: 'Download the .png and add it in the Minecraft Launcher under Skins.' },
]

function JoinServerStep() {
  const [unlocked, setUnlocked] = useState(false)
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [isShaking, setIsShaking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [justUnlocked, setJustUnlocked] = useState(false)
  const passwordInputRef = useRef(null)
  const serverIpInputRef = useRef(null)
  const copyButtonRef = useRef(null)
  const copiedTimeoutRef = useRef(null)

  useEffect(() => () => {
    if (copiedTimeoutRef.current !== null) window.clearTimeout(copiedTimeoutRef.current)
  }, [])

  const unlockStep = (event) => {
    event.preventDefault()
    if (password.trim().toUpperCase() !== STEP_FIVE_PASSWORD) {
      setPassword('')
      setPasswordError('Wrong password, try again')
      setIsShaking(false)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.requestAnimationFrame(() => {
          setIsShaking(true)
          passwordInputRef.current?.focus()
        })
      } else {
        passwordInputRef.current?.focus()
      }
      return
    }

    setPasswordError('')
    setPassword('')
    setUnlocked(true)
    setJustUnlocked(true)
    window.requestAnimationFrame(() => copyButtonRef.current?.focus())
  }

  const copyFromSelection = () => {
    const input = serverIpInputRef.current
    if (!input) return false

    input.focus()
    input.select()
    try {
      return document.execCommand('copy')
    } catch (error) {
      console.error('Could not copy the server IP using the selection fallback:', error)
      return false
    } finally {
      copyButtonRef.current?.focus()
    }
  }

  const copyServerIp = async () => {
    let copySucceeded = false
    try {
      if (typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(SERVER_IP)
        copySucceeded = true
      } else {
        copySucceeded = copyFromSelection()
      }
    } catch (error) {
      console.warn('Clipboard API failed; trying the selection fallback:', error)
      copySucceeded = copyFromSelection()
    }

    if (!copySucceeded) {
      console.error('Could not copy the server IP to the clipboard.')
      return
    }

    setCopied(true)
    if (copiedTimeoutRef.current !== null) window.clearTimeout(copiedTimeoutRef.current)
    copiedTimeoutRef.current = window.setTimeout(() => {
      setCopied(false)
      copiedTimeoutRef.current = null
    }, 1500)
  }

  return (
    <article className="card install-step install-step-five">
      <h2>Step 5</h2>
      {unlocked ? (
        <div className={`step-five-panel step-five-copy-panel${justUnlocked ? ' is-unlocking' : ''}`}>
          <img className="step-five-lock-icon" src="/sprites/klefki.png" alt="Klefki" />
          <h3 className="step-five-panel-title">Server IP</h3>
          <div className="step-five-copy-row">
            <input
              ref={serverIpInputRef}
              className="step-five-ip"
              type="text"
              aria-label="Server IP address"
              value={SERVER_IP}
              readOnly
            />
            <button
              ref={copyButtonRef}
              type="button"
              className="btn step-five-copy-button"
              aria-label="Copy server IP"
              onClick={copyServerIp}
            >
              <svg viewBox="0 0 16 16" width="20" height="20" shapeRendering="crispEdges" aria-hidden="true">
                {copied ? (
                  <path d="M1 7h3v3h3V7h3V4h4v3h-3v3H8v3H4v-3H1z" fill="var(--brown)" />
                ) : (
                  <>
                    <rect x="5" y="2" width="9" height="9" fill="none" stroke="var(--brown)" strokeWidth="2" />
                    <rect x="2" y="5" width="9" height="9" fill="var(--paper)" stroke="var(--brown)" strokeWidth="2" />
                  </>
                )}
              </svg>
            </button>
          </div>
          <span className="step-five-copied" aria-live="polite">{copied ? 'Copied!' : ''}</span>
        </div>
      ) : (
        <div className="step-five-panel step-five-lock-panel">
          <img className="step-five-lock-icon" src="/sprites/klefki.png" alt="Klefki" />
          <h3 className="step-five-panel-title">Server Locked</h3>
          <p id="step-five-password-error" className={`step-five-panel-hint${passwordError ? ' is-error' : ''}`} aria-live="polite">
            {passwordError || 'Join the server. Ask an admin for the password'}
          </p>
          <form className="step-five-password-form" onSubmit={unlockStep}>
            <label className="step-five-visually-hidden" htmlFor="step-five-password">Password</label>
            <input
              ref={passwordInputRef}
              id="step-five-password"
              className={`step-five-password${isShaking ? ' is-shaking' : ''}`}
              type="password"
              placeholder="Enter password"
              value={password}
              aria-describedby="step-five-password-error"
              onChange={(event) => {
                setPassword(event.target.value)
                setPasswordError('')
              }}
              onAnimationEnd={() => setIsShaking(false)}
            />
            <button type="submit" className="btn small step-five-unlock">Unlock</button>
          </form>
        </div>
      )}
    </article>
  )
}

export default function Installation() {
  const [viewer, setViewer] = useState(null)
  const triggerRef = useRef(null)
  const slides = STEPS.map((step) => ({
    title: step.title,
    description: step.description,
    src: step.src,
    alt: `${step.title} screenshot`,
    placeholderText: step.placeholderText,
    aspectRatio: '16 / 9',
  }))
  const skinSlides = SKIN_STEPS.map((step, index) => ({
    title: `Step ${index + 1}: ${step.title}`,
    description: step.description,
    src: `/skin_tut/Step${index + 1}_skin.png`,
    alt: `Screenshot for step ${index + 1}: ${step.title}`,
  }))

  useEffect(() => {
    if (viewer === null) triggerRef.current?.focus()
  }, [viewer])

  const openImage = (event, index, group = 'install') => {
    triggerRef.current = event.currentTarget
    setViewer({ index, group })
  }

  return (
    <>
      <Panel tone="yellow" sprite="pikachu" className="page-head">
        <div className="install-intro">
          <div className="install-intro-copy">
            <h1>Installation tutorial</h1>
            <p>Follow these easy steps to get the Cobblemon modpack ready. You'll be catching Pokémon in the snow in no time!</p>
          </div>
          <a
            className="btn install-download"
            href="/downloads/A%20Very%20Cobblemon%20Christmas%201.0.zip"
            download="A Very Cobblemon Christmas 1.0.zip"
          >
            Download zip
          </a>
        </div>
      </Panel>

      <Panel sprite="mudkip">
        <div className="grid install-steps">
          {STEPS.map((step) => (
            <article key={step.number} className="card install-step">
              <h2>{step.title}</h2>
              <button
                type="button"
                className="image-trigger"
                aria-label={`Enlarge screenshot for ${step.title}`}
                onClick={(event) => openImage(event, step.number - 1)}
              >
                {step.src ? (
                  <img className="install-step-image" src={step.src} alt={`${step.title} screenshot`} />
                ) : (
                  <div className="install-image-placeholder" aria-hidden="true">
                    Screenshot placeholder
                  </div>
                )}
              </button>
              <p>{step.description}</p>
            </article>
          ))}
          <JoinServerStep />
        </div>
      </Panel>

      <Panel className="skin-tutorial-panel">
        <div className="skin-tutorial-heading">
          <div className="skin-tutorial-heading-copy">
            <h2>Bonus Tip</h2>
            <p>How to change your skin in Minecraft</p>
          </div>
          <a className="btn small skin-skindex-link" href={SKIN_STEPS[0].href} target="_blank" rel="noopener noreferrer">
            Visit Skindex
          </a>
        </div>
        <div className="skin-tutorial-flow">
          {SKIN_STEPS.map((step, index) => (
            <article key={step.title} className="card skin-step-card">
              <button
                type="button"
                className="image-trigger skin-image-trigger"
                aria-label={`Enlarge screenshot for ${step.title}`}
                onClick={(event) => openImage(event, index, 'skin')}
              >
                <img
                  className="skin-step-image"
                  src={`/skin_tut/Step${index + 1}_skin.png`}
                  alt={`Screenshot for step ${index + 1}: ${step.title}`}
                />
              </button>
              <span className="skin-step-number">{`STEP ${index + 1}`}</span>
              <h3>{step.title}</h3>
              <p className="skin-step-description">{step.description}</p>
            </article>
          ))}
        </div>
      </Panel>

      {viewer !== null && (
        <ImageCarousel
          slides={viewer.group === 'skin' ? skinSlides : slides}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
        />
      )}
    </>
  )
}
