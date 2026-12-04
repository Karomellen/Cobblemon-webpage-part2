import { useRef } from 'react'

export default function useMobileSwipe(onSwipe, { swipeFrom = '' } = {}) {
  const start = useRef(null)
  const suppressClick = useRef(false)

  return {
    onTouchStart(event) {
      suppressClick.current = event.touches.length !== 1
      const control = event.target.closest('button, input, textarea, select')
      if (!window.matchMedia('(max-width: 480px)').matches || event.touches.length !== 1
        || (control && !(swipeFrom && control.matches(swipeFrom)))) {
        start.current = null
        return
      }
      const { clientX, clientY } = event.touches[0]
      start.current = { x: clientX, y: clientY }
    },
    onTouchMove(event) {
      if (!start.current || event.touches.length !== 1) return
      const { clientX, clientY } = event.touches[0]
      if (Math.hypot(clientX - start.current.x, clientY - start.current.y) > 10) {
        suppressClick.current = true
      }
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
      if (Math.hypot(dx, dy) > 10) suppressClick.current = true
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1)
    },
    onTouchCancel() {
      start.current = null
      suppressClick.current = false
    },
    onClickCapture(event) {
      if (suppressClick.current && event.detail !== 0) {
        event.preventDefault()
        event.stopPropagation()
      }
      suppressClick.current = false
    },
  }
}
