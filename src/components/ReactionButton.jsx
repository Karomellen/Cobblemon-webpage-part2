import { useId } from 'react'

export default function ReactionButton({
  emoji,
  src,
  label,
  count,
  people,
  isActive,
  isPending,
  disabled,
  onClick,
}) {
  const tooltipId = useId()
  const names = people.length ? people : []

  return (
    <span className="reaction-button-wrap">
      <button
        type="button"
        className={`archive-reaction-button${isActive ? ' is-active' : ''}`}
        aria-label={`${label}, ${count}${isActive ? ', selected' : ''}`}
        aria-pressed={isActive}
        aria-describedby={tooltipId}
        title={names.join(', ')}
        disabled={disabled || isPending}
        onClick={onClick}
      >
        {src ? <img className="reaction-chip-emote" src={src} alt="" /> : <span aria-hidden="true">{emoji}</span>}
        <span>{count}</span>
      </button>
      <span className="reaction-tooltip" id={tooltipId} role="tooltip">
        {names.length
          ? names.map((name, index) => <span key={`${name}-${index}`}>{name}</span>)
          : <span>No reactions yet</span>}
      </span>
    </span>
  )
}
