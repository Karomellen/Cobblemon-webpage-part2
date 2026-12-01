import Panel from '../components/Panel.jsx'
import ProfileCards from '../components/ProfileCards.jsx'
import SupportFeedback from '../components/SupportFeedback.jsx'
import faq from '../data/faq.json'

export default function Support() {
  return (
    <>
      <Panel
        tone="yellow"
        spriteUrl="https://img.pokemondb.net/sprites/black-white/anim/normal/chansey.gif"
        className="page-head"
      >
        <h1>Support</h1>
        <p>Stuck, confused or found a bug? Reach us on Discord, or check the common questions first.</p>
      </Panel>

      <Panel sprite="oshawott" count={2} className="team support-team team-centered">
        <div className="team-head">
          <h2 className="title-lg">Talk to us</h2>
          <p className="kicker">Don't be shy :3</p>
        </div>
        <ProfileCards />
      </Panel>

      <Panel sprite="rowlet" className="support-feedback-panel">
        <SupportFeedback />
      </Panel>

      <Panel sprite="rowlet">
        <h2 className="title-lg">Common questions</h2>
        <div className="inset faq-list">
          {faq.map((item) => (
            <details key={item.question} className="card faq">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </Panel>
    </>
  )
}
