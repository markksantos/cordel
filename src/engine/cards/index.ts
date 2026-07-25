import { registerCards } from '../registry'
import { BOITATA_CARDS } from './boitata'
import { CURUPIRA_CARDS } from './curupira'
import { NEUTRAL_CARDS } from './neutral'
import { TOKENS } from './tokens'

/** Collectible cards — the 66 that can appear in a deck. */
export const COLLECTIBLE = [...CURUPIRA_CARDS, ...BOITATA_CARDS, ...NEUTRAL_CARDS]

let registered = false

/** Idempotent so tests can call it freely. */
export function ensureCardsRegistered(): void {
  if (registered) return
  registerCards([...COLLECTIBLE, ...TOKENS])
  registered = true
}

export { BOITATA_CARDS, CURUPIRA_CARDS, NEUTRAL_CARDS, TOKENS }
