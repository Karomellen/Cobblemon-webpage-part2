import { useEffect, useRef, useState } from 'react'

const DIAL_STEP = 30
const DIAL_STEPS = 360 / DIAL_STEP
const RADIO_STATIONS = [
  'COCOA FM',
  'SNOW 101.2',
  'BAKERY BEATS',
  'DAYCARE RADIO',
  'VILLAGE NEWS',
  'FROSTY FOLK',
  'CABIN JAZZ',
  'NORTH WIND',
  'MITTEN MIX',
  'SLEIGH BELLS',
  'ICICLE INDIE',
  'NIGHT OWL FM',
]
const SKY_STARS = [
  { left: 9, top: 16 },
  { left: 23, top: 31 },
  { left: 39, top: 11 },
  { left: 56, top: 28 },
  { left: 71, top: 13 },
  { left: 88, top: 34 },
  { left: 16, top: 48 },
  { left: 48, top: 43 },
  { left: 81, top: 52 },
]
const CONFETTI_COLORS = ['var(--yellow)', 'var(--orange)', 'var(--blue-soft)', 'var(--red)']
const FIDGET_MUTE_KEY = 'cobblemon-fidget-muted'

function getSavedMutePreference() {
  try {
    const savedPreference = window.localStorage.getItem(FIDGET_MUTE_KEY)
    return savedPreference === null ? true : savedPreference === 'true'
  } catch (error) {
    console.warn('Could not read fidget sound preference:', error)
    return true
  }
}

function makeConfetti() {
  return Array.from({ length: 14 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 14 + Math.random() * 0.35
    const distance = 28 + Math.random() * 42
    return {
      id: `${Date.now()}-${index}`,
      style: {
        '--confetti-x': `${Math.cos(angle) * distance}px`,
        '--confetti-y': `${Math.sin(angle) * distance - 20}px`,
        '--confetti-rotate': `${Math.round(Math.random() * 360)}deg`,
        '--confetti-color': CONFETTI_COLORS[index % CONFETTI_COLORS.length],
      },
    }
  })
}

function makeSnowPuffs() {
  return Array.from({ length: 10 }, (_, index) => {
    const side = index % 2 === 0 ? -1 : 1
    return {
      id: `${Date.now()}-${index}`,
      style: {
        '--snow-puff-x': `${side * (18 + Math.random() * 42)}px`,
        '--snow-puff-y': `${-8 - Math.random() * 36}px`,
        '--snow-puff-size': `${3 + Math.round(Math.random() * 3)}px`,
      },
    }
  })
}

export default function FidgetPanel() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMuted, setIsMuted] = useState(getSavedMutePreference)
  const [snowballClicks, setSnowballClicks] = useState(0)
  const [isSnowmanPlopped, setIsSnowmanPlopped] = useState(false)
  const [isSnowballHolding, setIsSnowballHolding] = useState(false)
  const [snowballHoldProgress, setSnowballHoldProgress] = useState(0)
  const [squishKey, setSquishKey] = useState(0)
  const [snowPuffs, setSnowPuffs] = useState([])
  const [poppedBubbles, setPoppedBubbles] = useState([false, false, false])
  const [isSwitchOn, setIsSwitchOn] = useState(false)
  const [auroraValue, setAuroraValue] = useState(38)
  const [dialStep, setDialStep] = useState(0)
  const [dialClickKey, setDialClickKey] = useState(0)
  const [confetti, setConfetti] = useState([])
  const audioEngineRef = useRef(null)
  const sliderSoundRef = useRef(null)
  const sliderMotionRef = useRef({ value: null, time: 0 })
  const dialRef = useRef(null)
  const dialStepRef = useRef(0)
  const snowballHoldStartedAtRef = useRef(0)
  const snowballHoldDurationRef = useRef(0)
  const plopTimeoutRef = useRef(null)

  const ensureAudioEngine = (initialVolume = isMuted ? 0 : 0.15) => {
    if (audioEngineRef.current) return audioEngineRef.current
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return null

    const context = new AudioContextClass()
    const lowpass = context.createBiquadFilter()
    const masterGain = context.createGain()
    const noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 2), context.sampleRate)
    const noiseData = noiseBuffer.getChannelData(0)
    for (let index = 0; index < noiseData.length; index += 1) {
      noiseData[index] = Math.random() * 2 - 1
    }
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 4000
    masterGain.gain.value = initialVolume
    lowpass.connect(masterGain)
    masterGain.connect(context.destination)

    audioEngineRef.current = { context, lowpass, masterGain, noiseBuffer }
    return audioEngineRef.current
  }

  const playNoiseBurst = ({
    duration = 0.08,
    cutoff = 1200,
    q = 0.7,
    volume = 0.4,
    attack = 0.004,
    delay = 0,
    type = 'lowpass',
  }) => {
    if (isMuted) return
    const engine = ensureAudioEngine()
    if (!engine) return
    const { context, noiseBuffer, lowpass: masterFilter } = engine
    if (context.state === 'suspended') void context.resume()

    const variedDuration = duration * (0.9 + Math.random() * 0.2)
    const variedCutoff = cutoff * (0.94 + Math.random() * 0.12)
    const variedVolume = volume * (0.88 + Math.random() * 0.24)
    const startAt = context.currentTime + delay
    const endAt = startAt + variedDuration
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const envelope = context.createGain()
    source.buffer = noiseBuffer
    source.playbackRate.value = 0.94 + Math.random() * 0.12
    filter.type = type
    filter.frequency.value = variedCutoff
    filter.Q.value = q * (0.9 + Math.random() * 0.2)
    envelope.gain.setValueAtTime(0.0001, startAt)
    envelope.gain.linearRampToValueAtTime(variedVolume, startAt + Math.min(attack, variedDuration * 0.4))
    envelope.gain.exponentialRampToValueAtTime(0.0001, endAt)
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(masterFilter)
    source.start(startAt, Math.random() * (noiseBuffer.duration - variedDuration), variedDuration)
    source.stop(endAt + 0.02)
    source.addEventListener('ended', () => {
      source.disconnect()
      filter.disconnect()
      envelope.disconnect()
    }, { once: true })
  }

  const startSliderTexture = (value) => {
    if (isMuted) return
    const engine = ensureAudioEngine()
    if (!engine) return
    if (engine.context.state === 'suspended') void engine.context.resume()
    const now = performance.now()
    const previous = sliderMotionRef.current
    const elapsed = Math.max(now - previous.time, 24)
    const speed = previous.value === null ? 0 : Math.abs(value - previous.value) / elapsed
    sliderMotionRef.current = { value, time: now }

    let loop = sliderSoundRef.current
    if (loop?.stopTimer) {
      window.clearTimeout(loop.stopTimer)
      loop.stopTimer = null
    }
    if (!loop) {
      const source = engine.context.createBufferSource()
      const filter = engine.context.createBiquadFilter()
      const gain = engine.context.createGain()
      source.buffer = engine.noiseBuffer
      source.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = 1400
      filter.Q.value = 0.65
      gain.gain.value = 0.0001
      source.connect(filter)
      filter.connect(gain)
      gain.connect(engine.lowpass)
      source.start()
      loop = { source, filter, gain, silenceTimer: null, stopTimer: null }
      sliderSoundRef.current = loop
    }

    const targetVolume = Math.min(0.34, 0.035 + speed * 1.1)
    const cutoff = 900 + Math.min(speed * 8000, 1700)
    const currentTime = engine.context.currentTime
    loop.filter.frequency.setTargetAtTime(cutoff, currentTime, 0.025)
    loop.gain.gain.cancelScheduledValues(currentTime)
    loop.gain.gain.setTargetAtTime(targetVolume, currentTime, 0.018)
    if (loop.silenceTimer) window.clearTimeout(loop.silenceTimer)
    loop.silenceTimer = window.setTimeout(() => stopSliderTexture(), 120)
  }

  const stopSliderTexture = (immediate = false) => {
    const loop = sliderSoundRef.current
    const engine = audioEngineRef.current
    if (!loop || !engine) return
    if (loop.silenceTimer) window.clearTimeout(loop.silenceTimer)
    if (loop.stopTimer) window.clearTimeout(loop.stopTimer)
    const now = engine.context.currentTime
    loop.gain.gain.cancelScheduledValues(now)
    loop.gain.gain.setTargetAtTime(0.0001, now, immediate ? 0.005 : 0.025)
    loop.stopTimer = window.setTimeout(() => {
      if (sliderSoundRef.current !== loop) return
      loop.source.stop()
      loop.source.disconnect()
      loop.filter.disconnect()
      loop.gain.disconnect()
      sliderSoundRef.current = null
    }, immediate ? 80 : 260)
  }

  const playSnowballCrunch = (heldForMs) => {
    const holdAmount = Math.min(heldForMs / 1400, 1)
    const grainCount = 4
    for (let index = 0; index < grainCount; index += 1) {
      playNoiseBurst({
        duration: 0.055 + holdAmount * 0.065,
        cutoff: 1550 - holdAmount * 700,
        q: 0.65,
        volume: 0.22,
        attack: 0.009,
        delay: index * (0.027 + holdAmount * 0.018),
        type: 'bandpass',
      })
    }
    playNoiseBurst({
      duration: 0.2 + holdAmount * 0.12,
      cutoff: 950 - holdAmount * 300,
      q: 0.5,
      volume: 0.18,
      attack: 0.045 + holdAmount * 0.035,
      delay: 0.015,
      type: 'lowpass',
    })
  }

  const playBubblePop = (isUnpopping, bubbleIndex) => {
    const bubbleTone = bubbleIndex * 170
    const popVolume = isUnpopping ? 0.28 : 0.48
    playNoiseBurst({
      duration: 0.026,
      cutoff: 2450 + bubbleTone + Math.random() * 260,
      q: 1.25,
      volume: popVolume,
      attack: 0.0006,
      type: 'bandpass',
    })
    playNoiseBurst({
      duration: 0.048,
      cutoff: 760 + bubbleTone * 0.22,
      q: 0.75,
      volume: isUnpopping ? 0.11 : 0.23,
      attack: 0.001,
      delay: 0.003,
    })
    playNoiseBurst({
      duration: 0.075,
      cutoff: 1350 + Math.random() * 350,
      q: 0.65,
      volume: isUnpopping ? 0.045 : 0.09,
      attack: 0.006,
      delay: 0.016,
      type: 'bandpass',
    })
  }

  const playWoodTock = () => {
    playNoiseBurst({ duration: 0.055, cutoff: 780, q: 0.6, volume: 0.34, attack: 0.001, type: 'bandpass' })
    playNoiseBurst({ duration: 0.09, cutoff: 420, q: 0.5, volume: 0.12, attack: 0.002, delay: 0.012 })
  }

  const playRadioClick = () => {
    playNoiseBurst({ duration: 0.04, cutoff: 1100, q: 0.8, volume: 0.32, attack: 0.001, type: 'bandpass' })
    playNoiseBurst({ duration: 0.075, cutoff: 560, q: 0.55, volume: 0.15, attack: 0.002, delay: 0.012 })
    for (let index = 0; index < 3; index += 1) {
      playNoiseBurst({
        duration: 0.018 + Math.random() * 0.015,
        cutoff: 1700 + Math.random() * 900,
        q: 0.7,
        volume: 0.045,
        attack: 0.001,
        delay: 0.035 + index * 0.025,
        type: 'bandpass',
      })
    }
  }

  const playConfettiRustle = () => {
    for (let index = 0; index < 4; index += 1) {
      playNoiseBurst({
        duration: 0.13 + Math.random() * 0.08,
        cutoff: 900 + Math.random() * 700,
        q: 0.55,
        volume: 0.12,
        attack: 0.035,
        delay: index * 0.045,
      })
    }
    for (let index = 0; index < 5; index += 1) {
      playNoiseBurst({
        duration: 0.02 + Math.random() * 0.015,
        cutoff: 2400 + Math.random() * 800,
        q: 0.9,
        volume: 0.07,
        attack: 0.001,
        delay: 0.04 + index * 0.03,
        type: 'bandpass',
      })
    }
  }

  const playConfettiPop = () => {
    playNoiseBurst({ duration: 0.028, cutoff: 1800, q: 1, volume: 0.48, attack: 0.0007, type: 'bandpass' })
    playNoiseBurst({ duration: 0.065, cutoff: 680, q: 0.55, volume: 0.22, attack: 0.001, delay: 0.004 })
    playConfettiRustle()
  }

  const toggleSounds = () => {
    const nextMuted = !isMuted
    try {
      window.localStorage.setItem(FIDGET_MUTE_KEY, String(nextMuted))
    } catch (error) {
      console.warn('Could not save fidget sound preference:', error)
    }
    setIsMuted(nextMuted)
    const engine = audioEngineRef.current
    if (nextMuted) {
      if (engine) {
        engine.masterGain.gain.setTargetAtTime(0, engine.context.currentTime, 0.02)
        stopSliderTexture(true)
      }
    } else {
      const audio = ensureAudioEngine(0.15)
      if (audio) {
        audio.masterGain.gain.setTargetAtTime(0.15, audio.context.currentTime, 0.02)
        if (audio.context.state === 'suspended') void audio.context.resume()
      }
    }
  }

  useEffect(() => {
    const timeout = confetti.length
      ? window.setTimeout(() => setConfetti([]), 850)
      : undefined
    return () => {
      if (timeout) window.clearTimeout(timeout)
    }
  }, [confetti])

  useEffect(() => {
    const timeout = snowPuffs.length
      ? window.setTimeout(() => setSnowPuffs([]), 700)
      : undefined
    return () => {
      if (timeout) window.clearTimeout(timeout)
    }
  }, [snowPuffs])

  useEffect(() => {
    if (!isSnowballHolding) return undefined
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - snowballHoldStartedAtRef.current
      setSnowballHoldProgress(Math.min(elapsed / 1400, 1))
    }, 40)
    return () => window.clearInterval(interval)
  }, [isSnowballHolding])

  useEffect(() => () => {
    if (plopTimeoutRef.current) window.clearTimeout(plopTimeoutRef.current)
    if (sliderSoundRef.current?.silenceTimer) window.clearTimeout(sliderSoundRef.current.silenceTimer)
    if (sliderSoundRef.current?.stopTimer) window.clearTimeout(sliderSoundRef.current.stopTimer)
    if (audioEngineRef.current && audioEngineRef.current.context.state !== 'closed') {
      void audioEngineRef.current.context.close()
    }
  }, [])

  const selectDialStep = (step) => {
    const nextStep = (step + DIAL_STEPS) % DIAL_STEPS
    if (dialStepRef.current === nextStep) return
    dialStepRef.current = nextStep
    setDialStep(nextStep)
    setDialClickKey((key) => key + 1)
    playRadioClick()
  }

  const updateDialFromPointer = (event) => {
    const bounds = dialRef.current?.querySelector('.fidget-radio-knob')?.getBoundingClientRect()
    if (!bounds) return
    const dx = event.clientX - (bounds.left + bounds.width / 2)
    const dy = event.clientY - (bounds.top + bounds.height / 2)
    const degrees = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360
    selectDialStep(Math.round(degrees / DIAL_STEP) % DIAL_STEPS)
  }

  const rotateDial = (direction) => {
    selectDialStep(dialStepRef.current + direction)
  }

  const squishSnowball = () => {
    if (isSnowmanPlopped) return
    const nextCount = snowballClicks + 1
    const heldForMs = snowballHoldDurationRef.current
    snowballHoldDurationRef.current = 0
    setSnowballClicks(nextCount)
    setSquishKey((key) => key + 1)
    setSnowPuffs(makeSnowPuffs())
    playSnowballCrunch(heldForMs)
    if (nextCount >= 10) {
      playNoiseBurst({ duration: 0.38, cutoff: 850, q: 0.55, volume: 0.3, attack: 0.15 })
      setIsSnowmanPlopped(true)
      plopTimeoutRef.current = window.setTimeout(() => {
        setIsSnowmanPlopped(false)
        setSnowballClicks(0)
        setSquishKey(0)
        plopTimeoutRef.current = null
      }, 3200)
    }
  }

  const burstConfetti = () => {
    setConfetti(makeConfetti())
    playConfettiPop()
  }

  const handleAuroraChange = (event) => {
    const value = Number(event.target.value)
    startSliderTexture(value)
    playNoiseBurst({
      duration: 0.18,
      cutoff: 1450 + value * 7,
      q: 1.15,
      volume: 0.045 + (value / 100) * 0.06,
      attack: 0.07,
      type: 'bandpass',
    })
    setAuroraValue(value)
  }

  const auroraHue = 120 + auroraValue * 2
  const auroraIntensity = 0.18 + (auroraValue / 100) * 0.82
  const auroraHeight = 24 + auroraValue * 0.58

  return (
    <aside className="fidget-widget" aria-label="Carmens Fidget-toys">
      {isOpen && (
        <section id="fidget-panel" className="fidget-panel" aria-label="Fidget toys">
          <header className="fidget-panel-header">
            <h2>Carmens Fidget-toys</h2>
            <div className="fidget-panel-header-actions">
              <button
                type="button"
                className="fidget-icon-button"
                onClick={toggleSounds}
                aria-label={isMuted ? 'Turn sounds on' : 'Mute sounds'}
                title={isMuted ? 'Sound off' : 'Sound on'}
              >
                {isMuted ? 'MUTE' : 'SOUND'}
              </button>
              <button
                type="button"
                className="fidget-close-button"
                onClick={() => setIsOpen(false)}
                aria-label="Close fidget toys"
              >
                ×
              </button>
            </div>
          </header>

          <div className="fidget-panel-content">
            <section className="fidget-item">
              <div className="fidget-item-heading">
                <h3>Snowball squish</h3>
                <span className="fidget-snowball-count">{snowballClicks}/10</span>
              </div>
              <button
                type="button"
                className={`fidget-snowball-button${isSnowballHolding ? ' is-holding' : ''}`}
                aria-label={isSnowmanPlopped ? 'A tiny snowman; wait for it to melt' : 'Squish the snowball'}
                disabled={isSnowmanPlopped}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  snowballHoldStartedAtRef.current = Date.now()
                  setSnowballHoldProgress(0)
                  setIsSnowballHolding(true)
                }}
                onPointerUp={() => {
                  snowballHoldDurationRef.current = Date.now() - snowballHoldStartedAtRef.current
                  setIsSnowballHolding(false)
                  setSnowballHoldProgress(0)
                }}
                onPointerCancel={() => {
                  snowballHoldDurationRef.current = 0
                  setIsSnowballHolding(false)
                  setSnowballHoldProgress(0)
                }}
                onClick={squishSnowball}
              >
                {snowPuffs.map(({ id, style }) => (
                  <span key={id} className="fidget-snow-puff" style={style} aria-hidden="true" />
                ))}
                {isSnowmanPlopped ? (
                  <span className="fidget-snowman" aria-hidden="true">
                    <span className="fidget-snowman-head">
                      <i />
                      <i />
                      <b />
                    </span>
                    <span className="fidget-snowman-body" />
                    <span className="fidget-snowman-arm fidget-snowman-arm-left" />
                    <span className="fidget-snowman-arm fidget-snowman-arm-right" />
                  </span>
                ) : (
                  <span
                    key={squishKey}
                    className={`fidget-snowball${squishKey ? ' is-squishing' : ''}`}
                    style={{
                      transform: `scale(${1 + Math.min(snowballClicks, 9) * 0.055}) scaleX(${1 + snowballHoldProgress * 0.5}) scaleY(${1 - snowballHoldProgress * 0.4})`,
                    }}
                    onAnimationEnd={() => setSquishKey(0)}
                  >
                    <i />
                    <i />
                    <b />
                  </span>
                )}
                <span className="fidget-snowball-caption">
                  {isSnowmanPlopped ? 'PLOP!' : isSnowballHolding ? 'SQUISH...' : 'SNOWBALL!'}
                </span>
              </button>
            </section>

            <section className="fidget-item">
              <div className="fidget-item-heading">
                <h3>Pop-it</h3>
                <button
                  type="button"
                  className="fidget-text-button"
                  onClick={() => setPoppedBubbles([false, false, false])}
                >
                  Reset
                </button>
              </div>
              <div className="fidget-bubbles" aria-label="Pop-it bubbles">
                {poppedBubbles.map((isPopped, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`fidget-bubble${isPopped ? ' is-popped' : ''}`}
                    aria-label={`Bubble ${index + 1}${isPopped ? ', popped' : ''}`}
                    aria-pressed={isPopped}
                    onClick={() => {
                      setPoppedBubbles((bubbles) => bubbles.map((value, bubbleIndex) => (
                        bubbleIndex === index ? !value : value
                      )))
                      playBubblePop(isPopped, index)
                    }}
                  />
                ))}
              </div>
            </section>

            <section className="fidget-item fidget-switch-item">
              <h3>Toggle</h3>
              <button
                type="button"
                className={`fidget-switch${isSwitchOn ? ' is-on' : ''}`}
                role="switch"
                aria-checked={isSwitchOn}
                aria-label="Fidget toggle"
                onClick={() => {
                  setIsSwitchOn((on) => !on)
                  playWoodTock()
                }}
              >
                <span />
              </button>
            </section>

            <section className="fidget-item">
              <label className="fidget-range-label" htmlFor="fidget-aurora">
                <span>Northern lights</span>
                <output htmlFor="fidget-aurora">{auroraValue}%</output>
              </label>
              <div
                className={`fidget-aurora-sky${auroraValue === 100 ? ' is-max' : ''}`}
                style={{
                  '--aurora-hue': auroraHue,
                  '--aurora-intensity': auroraIntensity,
                  '--aurora-height': `${auroraHeight}px`,
                  '--aurora-mid-height': `${auroraHeight * 0.78}px`,
                  '--aurora-front-height': `${auroraHeight * 0.6}px`,
                  '--aurora-mid-opacity': auroraIntensity * 0.78,
                  '--aurora-front-opacity': auroraIntensity * 0.55,
                  '--village-light': 0.3 + auroraValue / 100 * 0.7,
                }}
                role="img"
                aria-label={`Snowy village beneath northern lights, intensity ${auroraValue} percent`}
              >
                {SKY_STARS.map(({ left, top }, index) => (
                  <span
                    key={index}
                    className="fidget-sky-star"
                    style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${index * -0.31}s` }}
                  />
                ))}
                <span className="fidget-aurora-ribbon fidget-aurora-ribbon-back" />
                <span className="fidget-aurora-ribbon fidget-aurora-ribbon-mid" />
                <span className="fidget-aurora-ribbon fidget-aurora-ribbon-front" />
                {auroraValue === 100 && <span className="fidget-shooting-star" aria-hidden="true" />}
                <span className="fidget-snowy-village" aria-hidden="true">
                  <span className="fidget-village-house fidget-village-house-left">
                    <i />
                  </span>
                  <span className="fidget-village-house fidget-village-house-mid">
                    <i />
                    <i />
                  </span>
                  <span className="fidget-village-house fidget-village-house-right">
                    <i />
                  </span>
                </span>
              </div>
              <input
                id="fidget-aurora"
                className="fidget-range"
                type="range"
                min="0"
                max="100"
                value={auroraValue}
                style={{ '--fidget-range-fill': `${auroraValue}%` }}
                onChange={handleAuroraChange}
                onPointerUp={() => stopSliderTexture()}
                onPointerCancel={() => stopSliderTexture(true)}
                onKeyUp={() => stopSliderTexture()}
              />
            </section>

            <section className="fidget-item fidget-dial-item">
              <h3>Retro radio</h3>
              <div
                ref={dialRef}
                className="fidget-radio-control"
                role="slider"
                aria-label="Retro radio station"
                aria-valuemin="0"
                aria-valuemax={DIAL_STEPS - 1}
                aria-valuenow={dialStep}
                aria-valuetext={RADIO_STATIONS[dialStep]}
                tabIndex={0}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  updateDialFromPointer(event)
                }}
                onPointerMove={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) updateDialFromPointer(event)
                }}
                onWheel={(event) => {
                  event.preventDefault()
                  rotateDial(event.deltaY > 0 ? 1 : -1)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                    event.preventDefault()
                    rotateDial(1)
                  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                    event.preventDefault()
                    rotateDial(-1)
                  }
                }}
              >
                <span className="fidget-radio-lcd">{RADIO_STATIONS[dialStep]}</span>
                <span className={`fidget-radio-led-ring${dialStep === DIAL_STEPS - 1 ? ' is-max' : ''}`}>
                  {Array.from({ length: DIAL_STEPS }, (_, index) => (
                    <i
                      key={index}
                      className={index <= dialStep ? 'is-lit' : ''}
                      style={{ '--led-angle': `${index * DIAL_STEP}deg`, '--led-index': index }}
                    />
                  ))}
                </span>
                <span
                  key={dialClickKey}
                  className={`fidget-radio-knob${dialClickKey ? ' is-clicking' : ''}`}
                  style={{
                    '--dial-angle': `${dialStep * DIAL_STEP}deg`,
                    transform: `rotate(${dialStep * DIAL_STEP}deg)`,
                  }}
                  onAnimationEnd={() => setDialClickKey(0)}
                >
                  <i className="fidget-radio-grip fidget-radio-grip-one" />
                  <i className="fidget-radio-grip fidget-radio-grip-two" />
                  <i className="fidget-radio-grip fidget-radio-grip-three" />
                  <i className="fidget-radio-grip fidget-radio-grip-four" />
                  <i className="fidget-radio-indicator" />
                  <i className="fidget-radio-hub" />
                </span>
              </div>
              <p className="fidget-dial-hint">Kosama</p>
            </section>

            <section className="fidget-item fidget-confetti-item">
              <h3>Snow party</h3>
              <div className="fidget-confetti-wrap">
                <button type="button" className="fidget-confetti-button" onClick={burstConfetti}>
                  Let it pop!
                </button>
                {confetti.map(({ id, style }) => (
                  <span key={id} className="fidget-confetti" style={style} aria-hidden="true" />
                ))}
              </div>
            </section>
          </div>
        </section>
      )}

      <button
        type="button"
        className="fidget-toggle-button"
        aria-expanded={isOpen}
        aria-controls="fidget-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        Carmens Fidget-toys
      </button>
    </aside>
  )
}
