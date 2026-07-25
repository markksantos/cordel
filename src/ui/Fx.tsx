import { useEffect, useState } from 'react'
import type { FxItem, Selection } from './useGame'

/** Ink splat for a death — an irregular blot, not a puff of smoke. */
function Splat() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M50 6 L62 26 L84 16 L76 40 L96 52 L74 62 L82 86 L58 76 L48 96 L38 74 L14 82 L22 58 L4 46 L26 36 L18 14 Z"
        fill="var(--ink)"
      />
    </svg>
  )
}

function FxNode({ item, onDone }: { item: FxItem; onDone: (id: number) => void }) {
  useEffect(() => {
    const ms = item.kind === 'death' ? 620 : 900
    const timer = window.setTimeout(() => onDone(item.id), ms)
    return () => clearTimeout(timer)
  }, [item, onDone])

  if (item.kind === 'death') {
    return (
      <div className="fx__splat" style={{ left: item.x, top: item.y }}>
        <Splat />
      </div>
    )
  }
  return (
    <div className="fx__num" data-kind={item.kind} style={{ left: item.x, top: item.y }}>
      {item.kind === 'shield' ? '✳' : item.kind === 'heal' ? `+${item.value}` : item.value}
    </div>
  )
}

export function FxLayer({
  items,
  onDone,
}: {
  items: FxItem[]
  onDone: (id: number) => void
}) {
  return (
    <div className="fx" aria-hidden="true">
      {items.map((item) => (
        <FxNode item={item} key={item.id} onDone={onDone} />
      ))}
    </div>
  )
}

/** A dashed printer's rule from whatever is selected to the cursor. */
export function AimLine({ selection }: { selection: Selection }) {
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (selection.kind === 'none') {
      setCursor(null)
      return
    }
    const move = (e: MouseEvent) => setCursor({ x: e.clientX, y: e.clientY })
    window.addEventListener('mousemove', move)
    return () => window.removeEventListener('mousemove', move)
  }, [selection])

  if (selection.kind === 'none' || !cursor) return null

  const selector =
    selection.kind === 'power'
      ? '[data-hero="0"]'
      : selection.kind === 'attacker'
        ? `[data-uid="${selection.uid}"]`
        : '.card--selected'
  const source = document.querySelector(selector)?.getBoundingClientRect()
  if (!source) return null

  const x1 = source.left + source.width / 2
  const y1 = source.top + source.height / 2
  const angle = Math.atan2(cursor.y - y1, cursor.x - x1)
  const head = 13

  return (
    <svg className="aim">
      <line className="aim__line" x1={x1} y1={y1} x2={cursor.x} y2={cursor.y} />
      <polygon
        className="aim__head"
        points={[
          `${cursor.x},${cursor.y}`,
          `${cursor.x - head * Math.cos(angle - 0.42)},${cursor.y - head * Math.sin(angle - 0.42)}`,
          `${cursor.x - head * Math.cos(angle + 0.42)},${cursor.y - head * Math.sin(angle + 0.42)}`,
        ].join(' ')}
      />
    </svg>
  )
}
