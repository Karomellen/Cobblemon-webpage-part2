import { motion } from 'motion/react'
import { spriteSrc } from '../sprites.js'





export default function Panel({ tone = 'cream', sprite, spriteUrl, spriteHref, spriteAlt = '', count = 1, className = '', children }) {
  return (
    <motion.section
      className={`panel panel-${tone} ${className}`}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: 'spring', stiffness: 120, damping: 18 }}
    >
      {(sprite || spriteUrl) && (
        <div className="gutter" aria-hidden={spriteHref ? undefined : true}>
          {Array.from({ length: count }, (_, i) => {
            const image = (
              <img
                key={i}
                src={spriteUrl ?? spriteSrc(sprite)}
                alt={spriteHref ? spriteAlt : ''}
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            )

            return spriteHref ? (
              <a key={`sprite-link-${i}`} href={spriteHref} target="_blank" rel="noopener noreferrer">{image}</a>
            ) : image
          })}
        </div>
      )}
      {children}
    </motion.section>
  )
}
