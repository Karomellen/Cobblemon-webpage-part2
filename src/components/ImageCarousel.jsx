import { useEffect, useRef, useState } from 'react'
import useMobileSwipe from '../hooks/useMobileSwipe.js'

export default function ImageCarousel({ slides, initialIndex, onClose, variant = '' }) {
  const [index, setIndex] = useState(() => Math.max(0, Math.min(initialIndex, slides.length - 1)))
  const dialogRef = useRef(null)
  const backdropRef = useRef(null)
  const slide = slides[index]

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (slides.length > 1 && event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((current) => (current - 1 + slides.length) % slides.length)
      } else if (slides.length > 1 && event.key === 'ArrowRight') {
        event.preventDefault()
        setIndex((current) => (current + 1) % slides.length)
      } else if (event.key === 'Tab') {
        const dialog = dialogRef.current
        const controls = dialog?.querySelectorAll(
          'button:not(:disabled), textarea:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        )
        if (!controls?.length) return

        const first = controls[0]
        const last = controls[controls.length - 1]
        const focusIsOutside = !dialog.contains(document.activeElement)
        if (event.shiftKey && (focusIsOutside || document.activeElement === first)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (focusIsOutside || document.activeElement === last)) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, slides.length])

  useEffect(() => {
    if (variant !== 'archive-image-viewer' || !window.visualViewport) return
    const viewport = window.visualViewport
    const updateViewport = () => {
      const backdrop = backdropRef.current
      if (!backdrop) return
      if (window.matchMedia('(max-width: 480px)').matches) {
        backdrop.style.setProperty('--visual-viewport-height', `${viewport.height}px`)
        backdrop.style.setProperty('--visual-viewport-top', `${viewport.offsetTop}px`)
        if (dialogRef.current?.contains(document.activeElement)
          && document.activeElement.matches('textarea, input')) {
          const field = document.activeElement
          window.requestAnimationFrame(() => {
            if (document.activeElement === field) {
              const target = field.closest('.archive-comment-form') || field
              target.scrollIntoView({ block: 'end' })
            }
          })
        }
      } else {
        backdrop.style.removeProperty('--visual-viewport-height')
        backdrop.style.removeProperty('--visual-viewport-top')
      }
    }
    updateViewport()
    viewport.addEventListener('resize', updateViewport)
    viewport.addEventListener('scroll', updateViewport)
    return () => {
      viewport.removeEventListener('resize', updateViewport)
      viewport.removeEventListener('scroll', updateViewport)
    }
  }, [variant])

  const goTo = (direction) => {
    setIndex((current) => (current + direction + slides.length) % slides.length)
  }
  const swipeHandlers = useMobileSwipe((direction) => {
    if (slides.length > 1) goTo(direction)
  })

  return (
    <div
      className={`image-lightbox ${variant}`}
      ref={backdropRef}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="image-lightbox-content"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Image viewer"
      >
        <button type="button" className="lightbox-close" onClick={onClose} autoFocus aria-label="Close image viewer">
          ×
        </button>
        <button
          type="button"
          className="lightbox-arrow previous"
          aria-label="Previous image"
          disabled={slides.length < 2}
          onClick={() => goTo(-1)}
        >
          {'\u25C0'}
        </button>
        <figure className="lightbox-figure" {...swipeHandlers}>
          {slide.src ? (
            <img className="lightbox-image" src={slide.src} alt={slide.alt || slide.title} />
          ) : (
            <div
              className="lightbox-placeholder"
              role="img"
              aria-label={slide.placeholderText}
              style={{ aspectRatio: slide.aspectRatio || '4 / 3' }}
            >
              {slide.placeholderText}
            </div>
          )}
          <figcaption className="lightbox-caption">
            {slide.caption ?? (
              <>
                {slide.title && <strong>{slide.title}</strong>}
                {slide.description && <span>{slide.description}</span>}
              </>
            )}
          </figcaption>
          {slide.extraContent && (
            <div className="lightbox-extra-content">
              {slide.extraContent}
            </div>
          )}
        </figure>
        <button
          type="button"
          className="lightbox-arrow next"
          aria-label="Next image"
          disabled={slides.length < 2}
          onClick={() => goTo(1)}
        >
          {'\u25B6'}
        </button>
        <p className="lightbox-counter" aria-live="polite">
          {index + 1} / {slides.length}
        </p>
      </div>
    </div>
  )
}
