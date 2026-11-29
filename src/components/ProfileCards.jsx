import { motion } from 'motion/react'
import { PROFILES } from '../config.js'
import { spriteSrc } from '../sprites.js'

const SPRITES = ['pikachu', 'rowlet', 'furret', 'mudkip', 'oshawott']

export default function ProfileCards() {
  return (
    <div className="profiles">
      {PROFILES.map((p, i) => (
        <motion.article key={p.handle} className="profile" whileHover={{ y: -8, rotate: i % 2 ? 1.5 : -1.5 }}>
          <div className="portrait">
            <img src={spriteSrc(p.sprite ?? SPRITES[i % SPRITES.length])} alt={`${p.sprite ?? SPRITES[i % SPRITES.length]} Pokémon sprite for ${p.handle}`} />
          </div>
          <h3 className="handle">{p.handle}</h3>
          <p className="role">{p.role}</p>
          {p.url && (
            <a className="btn small" href={p.url} target="_blank" rel="noopener noreferrer">
              Discord profile
            </a>
          )}
        </motion.article>
      ))}
    </div>
  )
}
