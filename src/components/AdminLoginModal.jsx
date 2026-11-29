import { useEffect, useRef, useState } from 'react'

export default function AdminLoginModal({ error, isSubmitting, onClose, onSubmit }) {
  const [password, setPassword] = useState('')
  const passwordRef = useRef(null)

  useEffect(() => {
    passwordRef.current?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const submit = (event) => {
    event.preventDefault()
    onSubmit(password)
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="admin-login-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
      >
        <h2 id="admin-login-title">Admin login</h2>
        <form onSubmit={submit}>
          <label htmlFor="admin-password">Password</label>
          <input
            ref={passwordRef}
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error && <p className="admin-form-error" role="alert">{error}</p>}
          <div className="admin-modal-actions">
            <button type="submit" className="btn primary" disabled={isSubmitting}>
              {isSubmitting ? 'Checking…' : 'Log in'}
            </button>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </section>
    </div>
  )
}
