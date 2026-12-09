import { hostOf } from '@shared/url'
import { BRAND_ICON_ROWS } from './brand-icons.generated'

/** A built-in mark of a popular service: from Simple Icons (CC0), shipped with the app, never loaded from anywhere. */
export interface BrandIcon {
  title: string
  /** The brand colour: the tile behind the glyph. */
  background: string
  /** The glyph colour on that tile, white or black: whichever reads at ≥ 4.5:1 (`brandInk`). */
  ink: '#ffffff' | '#000000'
  /** The path of the 24×24 glyph, for `<svg viewBox="0 0 24 24">`. */
  path: string
}

const MIN_CONTRAST = 4.5

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast of the glyph colour on the tile colour (hex without «#»). */
export function inkContrast(ink: BrandIcon['ink'], hex: string): number {
  const tile = luminance(hex)
  const mark = ink === '#ffffff' ? 1 : 0
  return (Math.max(tile, mark) + 0.05) / (Math.min(tile, mark) + 0.05)
}

/**
 * White glyph when it reads on the brand colour (≥ 4.5:1), otherwise black. Black on a colour white fails on
 * (luminance above 0.18) always gives ≥ 4.66:1, so every brand colour, from near-white to near-black, passes.
 */
export function brandInk(hex: string): BrandIcon['ink'] {
  return inkContrast('#ffffff', hex) >= MIN_CONTRAST ? '#ffffff' : '#000000'
}

const BY_DOMAIN = new Map<string, BrandIcon>()
for (const [domains, title, hex, path] of BRAND_ICON_ROWS) {
  const icon: BrandIcon = { title, background: `#${hex}`, ink: brandInk(hex), path }
  for (const domain of domains) BY_DOMAIN.set(domain, icon)
}

/**
 * The built-in icon of the site's service, or null. Matches the host's own domain or its subdomains
 * (`www.`, `mail.`, `m.`), the narrowest listed domain first (`mail.google.com` is Gmail, `docs.google.com` Docs,
 * `google.com` Google). «notgithub.com» and «github.com.evil.com» are not GitHub: whole labels only.
 * No network: the table is part of the app.
 */
export function brandIconFor(url: string): BrandIcon | null {
  const host = hostOf(url)?.toLowerCase().replace(/\.$/, '')
  if (!host) return null
  const labels = host.split('.')
  for (let i = 0; i < labels.length - 1; i++) {
    const icon = BY_DOMAIN.get(labels.slice(i).join('.'))
    if (icon) return icon
  }
  return null
}
