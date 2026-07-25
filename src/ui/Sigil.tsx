// Procedural woodcut glyph, stamped from a card's seed. Placeholder art that
// is still deliberate: crude relief shapes rather than a grey box, so the board
// reads as printed even before the illustrations land. Each seed picks one of
// four block layouts so a full board doesn't read as the same mark repeated.

function seeded(seed: number): () => number {
  let s = (seed * 2654435761) % 4294967296
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const polar = (r: number, a: number) => `${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`

function rays(rand: () => number, count: number, from: number, to: number): string[] {
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.25
    const inner = from + rand() * 5
    const outer = to + rand() * 7
    const w = 0.07 + rand() * 0.13
    out.push(
      `M ${polar(inner, angle - w)} L ${polar(outer, angle - w / 2)} L ${polar(outer, angle + w / 2)} L ${polar(inner, angle + w)} Z`,
    )
  }
  return out
}

function blob(rand: () => number, vertices: number, base: number, jitter: number): string {
  const points: string[] = []
  for (let i = 0; i < vertices; i++) {
    const angle = (i / vertices) * Math.PI * 2
    const radius = base + rand() * jitter
    points.push(`${50 + Math.cos(angle) * radius},${50 + Math.sin(angle) * radius * 1.12}`)
  }
  return points.join(' ')
}

export function Sigil({ seed, tone }: { seed: number; tone: string }) {
  const rand = seeded(seed + 1)
  // Straight off the seed so consecutive cards get different blocks instead of
  // clustering on whatever the PRNG's first draw happens to favour.
  const layout = seed % 4
  const speckles = Array.from({ length: 12 }, () => ({
    x: rand() * 100,
    y: rand() * 100,
    r: 0.5 + rand() * 1.1,
  }))

  return (
    <svg viewBox="0 0 100 100" className="sigil" aria-hidden="true">
      {/* Sunburst — the block behind a figure. */}
      {layout === 0 && (
        <>
          <g fill={tone}>
            {rays(rand, 7 + Math.floor(rand() * 6), 20, 38).map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <polygon
            points={blob(rand, 5 + Math.floor(rand() * 4), 12, 9)}
            fill="var(--ink)"
          />
        </>
      )}

      {/* Horizon — a mass sitting on a ruled ground line. */}
      {layout === 1 && (
        <>
          <rect x="0" y="62" width="100" height="6" fill="var(--ink)" />
          <rect x="0" y="72" width="100" height="2.5" fill={tone} />
          <polygon
            points={blob(rand, 6 + Math.floor(rand() * 3), 22, 11)}
            fill="var(--ink)"
          />
          <circle
            cx={22 + rand() * 12}
            cy={22 + rand() * 8}
            r={5 + rand() * 4}
            fill={tone}
          />
        </>
      )}

      {/* Hatching — the printer's shading, cut in parallel lines. */}
      {layout === 2 && (
        <>
          <g stroke={tone} strokeWidth={2 + rand() * 1.6}>
            {Array.from({ length: 9 }, (_, i) => (
              <line key={i} x1="4" y1={10 + i * 10} x2="96" y2={4 + i * 10} />
            ))}
          </g>
          <polygon points={blob(rand, 7, 24, 8)} fill="var(--ink)" />
          <polygon points={blob(rand, 5, 10, 5)} fill={tone} />
        </>
      )}

      {/* Medallion — concentric rings around a cut centre. */}
      {layout === 3 && (
        <>
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--ink)" strokeWidth="3" />
          <circle cx="50" cy="50" r="31" fill="none" stroke={tone} strokeWidth="6" />
          <g fill="var(--ink)">
            {rays(rand, 10 + Math.floor(rand() * 5), 28, 39).map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <polygon
            points={blob(rand, 4 + Math.floor(rand() * 4), 15, 7)}
            fill="var(--ink)"
          />
        </>
      )}

      <g fill="var(--ink)" opacity="0.45">
        {speckles.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} />
        ))}
      </g>
    </svg>
  )
}
