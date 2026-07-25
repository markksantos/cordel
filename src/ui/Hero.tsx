import { ART } from './artManifest'
import { Sigil } from './Sigil'
import { HEROES } from '../engine/heroes'
import { HERO_POWER_COST } from '../engine/rules'
import type { PlayerIdx, PlayerState } from '../engine/types'

// Distinct layouts and dye colours so the two heroes never read as the same
// mark while they are still standing in for the portraits.
const HERO_MARK: Record<string, { seed: number; tone: string }> = {
  curupira: { seed: 201, tone: 'var(--mata)' },
  boitata: { seed: 202, tone: 'var(--cochineal)' },
}

export function HeroPortrait({ heroId }: { heroId: string }) {
  if (ART.has(`hero_${heroId}`)) return <img src={`/art/hero_${heroId}.jpg`} alt="" />
  return <Sigil seed={HERO_MARK[heroId].seed} tone={HERO_MARK[heroId].tone} />
}

export function HeroPanel({
  player,
  idx,
  targetable,
  onTarget,
  onPower,
  powerEnabled,
  showTitle,
}: {
  player: PlayerState
  idx: PlayerIdx
  targetable?: boolean
  onTarget?: () => void
  onPower?: () => void
  powerEnabled?: boolean
  showTitle?: boolean
}) {
  const hero = HEROES[player.hero.heroId]
  return (
    <div className={`hero${targetable ? ' hero--targetable' : ''}`}>
      {/* The medal clips its art, so the health stamp hangs off the wrapper. */}
      <div className="hero__portrait">
        <div
          className="hero__medal"
          data-hero={idx}
          onClick={targetable ? onTarget : undefined}
          role={targetable ? 'button' : undefined}
          aria-label={`${hero.name}, ${player.hero.health} de vida`}
        >
          <HeroPortrait heroId={hero.id} />
        </div>
        <span className="hero__hp stamp">{player.hero.health}</span>
      </div>
      <div className="hero__meta">
        <span className="hero__name">{hero.name}</span>
        {showTitle && <span className="hero__title">{hero.title}</span>}
      </div>
      {onPower && (
        <button
          type="button"
          className="hero__power"
          onClick={onPower}
          disabled={!powerEnabled}
          title={hero.powerText}
        >
          <span className="hero__power-cost stamp">{HERO_POWER_COST}</span>
          {hero.powerName}
        </button>
      )}
    </div>
  )
}

export function ManaTrack({ player }: { player: PlayerState }) {
  return (
    <div className="mana" aria-label={`${player.mana} de ${player.maxMana} mana`}>
      <span className="mana__count">
        Mana {player.mana}/{player.maxMana}
      </span>
      {Array.from({ length: Math.max(player.maxMana, player.mana) }, (_, i) => (
        <span className="mana__pip" key={i} data-full={i < player.mana} />
      ))}
    </div>
  )
}
