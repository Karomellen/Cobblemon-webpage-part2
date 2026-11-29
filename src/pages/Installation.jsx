import { useEffect, useRef, useState } from 'react'
import ImageCarousel from '../components/ImageCarousel.jsx'
import Panel from '../components/Panel.jsx'

const STEPS = [
  'Find the big button and download the modlist, silly!',
  'You should now have a ZIP file! Open the Minecraft tab in CurseForge and click Import.',
  'Click "Choose zip file" and select the file you just downloaded.',
  'Click the little Play button in the top-left corner.',
].map((description, index) => ({
  number: index + 1,
  title: `Step ${index + 1}`,
  description,
  placeholderText: `Screenshot placeholder for step ${index + 1}`,
}))

export default function Installation() {
  const [viewerIndex, setViewerIndex] = useState(null)
  const triggerRef = useRef(null)
  const slides = STEPS.map((step) => ({
    title: step.title,
    description: step.description,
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
        <h1>Installation tutorial</h1>
        <p>Follow these easy steps to get the Cobblemon modpack ready. You'll be catching Pokémon in the snow in no time!</p>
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
                <div className="install-image-placeholder" aria-hidden="true">
                  Screenshot placeholder
                </div>
              </button>
              <p>{step.description}</p>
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
