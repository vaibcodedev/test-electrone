/** Hex → [r, g, b]. */
function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Drops near-duplicates (two limes, five greys looked like a bug): keeps colours at least ~50 apart. */
export function distinctColors(palette: string[], max = 16): string[] {
  const kept: string[] = []
  for (const c of palette) {
    const [r, g, b] = rgb(c)
    const close = kept.some((k) => {
      const [r2, g2, b2] = rgb(k)
      return Math.hypot(r - r2, g - g2, b - b2) < 50
    })
    if (!close) kept.push(c)
    if (kept.length >= max) break
  }
  return kept
}
