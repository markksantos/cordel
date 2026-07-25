import { Sigil } from './Sigil'
import { getOmenDef } from '../engine/omens'

/** The Agouro hangs from the barbante strung across the spread. Keying the
 *  element on the omen id replays the swing whenever a new one flips. */
export function OmenPage({ omenId }: { omenId: string | null }) {
  if (!omenId) return null
  const omen = getOmenDef(omenId)
  return (
    <aside className="omen corners" key={omenId} aria-live="polite">
      <div className="omen__label">Agouro do turno</div>
      <div className="omen__sigil">
        <Sigil seed={omen.sigil} tone="var(--ochre)" />
      </div>
      <h2 className="omen__name">{omen.name}</h2>
      <hr className="omen__rule" />
      <p className="omen__text">{omen.text}</p>
    </aside>
  )
}
