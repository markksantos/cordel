import type { ReactNode } from 'react'
import { ART } from './artManifest'
import { Sigil } from './Sigil'
import { effectiveAttack, effectiveMaxHealth, hasKeyword } from '../engine/rules'
import type { CardDef, GameState, Minion } from '../engine/types'

const TONE_BY_FACTION: Record<string, string> = {
  curupira: 'var(--mata)',
  boitata: 'var(--cochineal)',
  neutral: 'var(--indigo)',
}

/** Splits `[Grito] Compre uma carta.` into styled keyword runs. */
export function richText(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\])/).map((chunk, i) => {
    if (chunk.startsWith('[') && chunk.endsWith(']')) {
      return (
        <b className="kw" key={i}>
          {chunk.slice(1, -1)}
        </b>
      )
    }
    return <span key={i}>{chunk}</span>
  })
}

/** Seeded so each printing sits at its own slight misregistration. */
function misprint(seed: number): { '--misprint-x': string; '--misprint-y': string } {
  const x = ((seed * 37) % 7) / 2 - 1.5
  const y = ((seed * 53) % 5) / 2 - 1
  return { '--misprint-x': `${x}px`, '--misprint-y': `${y}px` }
}

/** An illustration when the set has one, otherwise the procedural block. */
export function Art({ def }: { def: CardDef }) {
  if (ART.has(def.id)) return <img src={`/art/${def.id}.jpg`} alt="" loading="lazy" />
  return <Sigil seed={def.sigil ?? 0} tone={TONE_BY_FACTION[def.faction]} />
}

export interface CardProps {
  def: CardDef
  cost: number
  playable?: boolean
  affordable?: boolean
  selected?: boolean
  /** False when a parent element owns the click (the mulligan wraps cards in
   *  its own button, and a button inside a button is invalid HTML). */
  interactive?: boolean
  style?: React.CSSProperties
  onClick?: () => void
}

export function Card({
  def,
  cost,
  playable,
  affordable,
  selected,
  interactive = true,
  style,
  onClick,
}: CardProps) {
  const classes = [
    'card',
    'card--hand',
    'corners',
    playable ? 'card--playable' : '',
    selected ? 'card--selected' : '',
    affordable === false ? 'card--unaffordable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const Tag = interactive ? 'button' : 'div'

  return (
    <Tag
      {...(interactive
        ? { type: 'button' as const, onClick, disabled: !playable }
        : { 'aria-hidden': true })}
      className={classes}
      data-faction={def.faction}
      data-rarity={def.rarity}
      style={{ ...misprint(def.sigil ?? 1), ...style } as React.CSSProperties}
      title={def.flavor ? `${def.text}\n\n“${def.flavor}”` : def.text}
      aria-label={`${def.name}, custo ${cost}. ${def.text}`}
    >
      <div className="card__art">
        <Art def={def} />
      </div>
      <div className="card__banner">{def.name}</div>
      {/* Flavour lives in the tooltip, not on the face — the printed card only
          carries rules text, the way a real card does. */}
      <div className="card__text">{richText(def.text)}</div>
      <span className="card__cost stamp">{cost}</span>
      {def.type === 'minion' ? (
        <>
          <span className="card__atk stamp">{def.attack}</span>
          <span className="card__hp stamp">{def.health}</span>
        </>
      ) : (
        <span className="card__type">Magia</span>
      )}
    </Tag>
  )
}

export interface MinionProps {
  state: GameState
  minion: Minion
  def: CardDef
  ready?: boolean
  attacking?: boolean
  targetable?: boolean
  onClick?: () => void
}

export function MinionView({
  state,
  minion,
  def,
  ready,
  attacking,
  targetable,
  onClick,
}: MinionProps) {
  const attack = effectiveAttack(state, minion)
  const maxHealth = effectiveMaxHealth(minion)
  const guarda = hasKeyword(minion, 'guarda')

  const classes = [
    'minion',
    'corners',
    guarda ? 'minion--guarda' : '',
    minion.frozen ? 'minion--frozen' : '',
    hasKeyword(minion, 'camuflado') ? 'minion--camuflado' : '',
    ready ? 'minion--ready' : '',
    attacking ? 'minion--attacking' : '',
    targetable ? 'minion--targetable' : '',
    !ready && !targetable && minion.owner === state.active ? 'minion--spent' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const badges: [string, string][] = []
  if (hasKeyword(minion, 'benzido')) badges.push(['benzido', 'B'])
  if (hasKeyword(minion, 'redemoinho')) badges.push(['redemoinho', 'R'])
  if (hasKeyword(minion, 'impeto')) badges.push(['impeto', 'Í'])
  if (minion.frozen) badges.push(['frozen', '✳'])

  return (
    <div
      className={classes}
      data-uid={minion.uid}
      data-faction={def.faction}
      data-rarity={def.rarity}
      style={misprint(def.sigil ?? 1) as React.CSSProperties}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      aria-label={`${def.name} ${attack}/${minion.health}`}
    >
      <div className="minion__art">
        <Art def={def} />
      </div>
      <div className="minion__name">{def.name}</div>
      <span className="minion__atk stamp">{attack}</span>
      <span className="minion__hp stamp" data-hurt={minion.health < maxHealth}>
        {minion.health}
      </span>
      {badges.length > 0 && (
        <div className="minion__badges">
          {badges.map(([kind, glyph]) => (
            <span className="badge" data-kind={kind} key={kind} title={kind}>
              {glyph}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
