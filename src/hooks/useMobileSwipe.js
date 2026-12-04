import { useRef } from 'react'

export default function useMobileSwipe(onSwipe) {
  const start = useRef(null)

  return {
    onTouchStart(event) {
      if (!window.matchMedia('(max-width: 480px)').matches || event.touches.length !== 1
        || event.target.closest('button, input, textarea, select')) {
        start.current = null
        return
      }
      const { clientX, clientY } = event.touches[0]
      start.current = { x: clientX, y: clientY }
    },
    onTouchEnd(event) {
      if (!start.current || event.changedTouches.length !== 1) {
        start.current = null
        return
      }
      const { clientX, clientY } = event.changedTouches[0]
      const dx = clientX - start.current.x
      const dy = clientY - start.current.y
      start.current = null
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1)
    },
    onTouchCancel() {
      start.current = null
    },
  }
}
