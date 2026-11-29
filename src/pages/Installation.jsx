import { useEffect, useRef, useState } from 'react'
import ImageCarousel from '../components/ImageCarousel.jsx'
import Panel from '../components/Panel.jsx'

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
    description: 'Click the little Play button in the top-left corner.',
    src: '/Install-Steps/Step_4.png',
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

export default function Installation() {
  const [viewerIndex, setViewerIndex] = useState(null)
  const triggerRef = useRef(null)
  const slides = STEPS.map((step) => ({
    title: step.title,
    description: step.description,
    src: step.src,
    alt: `${step.title} screenshot`,
    placeholderText: step.placeholderText,
    aspectRatio: '16 / 9',
  }))

  useEffect(() => {
    if (viewerIndex === null) triggerRef.current?.focus()
  }, [viewerIndex])

  const openImage = (event, index) => {
    triggerRef.current = event.currentTarget
    setViewerIndex(index)
  }

  return (
    <>
      <Panel tone="yellow" sprite="pikachu" className="page-head">
        <div className="install-intro">
          <div className="install-intro-copy">
            <h1>Installation tutorial</h1>
            <p>Follow these easy steps to get the Cobblemon modpack ready. You'll be catching Pokémon in the snow in no time!</p>
          </div>
          <button type="button" className="btn install-download" aria-disabled="true" title="The modlist ZIP will be available soon.">
            Download zip
          </button>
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
                  <img className="install-step-image" src={step.src} alt="" />
                ) : (
                  <div className="install-image-placeholder" aria-hidden="true">
                    Screenshot placeholder
                  </div>
                )}
              </button>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </Panel>

      <Panel className="skin-tutorial-panel">
        <div className="skin-tutorial-heading">
          <div className="skin-tutorial-heading-copy">
            <h2>Bonus Tip</h2>
            <p>How to change your skin in Minecraft</p>
          </div>
          <a className="btn small install-download skin-skindex-link" href={SKIN_STEPS[0].href} target="_blank" rel="noopener noreferrer">
            Visit Skindex
          </a>
        </div>
        <div className="skin-tutorial-flow">
          {SKIN_STEPS.map((step, index) => (
            <article key={step.title} className="card skin-step-card">
              <img
                className="skin-step-image"
                src={`/skin_tut/Step${index + 1}_skin.png`}
                alt={`Screenshot for step ${index + 1}: ${step.title}`}
              />
              <span className="skin-step-number">{`STEP ${index + 1}`}</span>
              <h3>{step.title}</h3>
              <p className="skin-step-description">{step.description}</p>
            </article>
          ))}
        </div>
      </Panel>

      {viewerIndex !== null && (
        <ImageCarousel
          slides={slides}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </>
  )
}
