import type { CardDef } from './types'

// Card behaviour lives here, out of GameState. Cards register themselves;
// rules.ts only ever reads this map, so there is no import cycle between
// rules and the card definitions that call its helpers.

const defs = new Map<string, CardDef>()

export function registerCards(cards: CardDef[]): void {
  for (const card of cards) {
    if (defs.has(card.id)) throw new Error(`duplicate card id: ${card.id}`)
    defs.set(card.id, card)
  }
}

export function getDef(defId: string): CardDef {
  const def = defs.get(defId)
  if (!def) throw new Error(`unknown card id: ${defId}`)
  return def
}

export function allDefs(): CardDef[] {
  return [...defs.values()]
}

export function hasDef(defId: string): boolean {
  return defs.has(defId)
}
