const SNOWFLAKES = Array.from({ length: 90 }, () => ({
  left: `${Math.random() * 100}%`,
  size: `${2 + Math.random() * 4}px`,
  opacity: 0.45 + Math.random() * 0.45,
  duration: `${12 + Math.random() * 14}s`,
  delay: `${-Math.random() * 26}s`,
  drift: `${-18 + Math.random() * 36}px`,
}))

export default function Snowfall() {
  return (
    <div className="snow-field" aria-hidden="true">
      {SNOWFLAKES.map((flake, index) => (
        <i
          className="snowflake"
          key={index}
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            '--snow-drift': flake.drift,
          }}
        />
      ))}
    </div>
  )
}
