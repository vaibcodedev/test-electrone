import { PALETTE, type PaletteColor } from '@shared/colors'
import { hostOf } from '@shared/url'

/** Lime is the page's one accent (DS §1): a tile never takes it. */
const TILE_COLORS = PALETTE.filter((c) => c !== '#d4f542')

/** The same site always gets the same colour from the shared palette. */
export function hostColor(url: string): PaletteColor {
  const host = hostOf(url) ?? url
  let h = 7
  for (const ch of host) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TILE_COLORS[h % TILE_COLORS.length]
}

/** The letter on a site without a favicon: the host's first letter or digit, else the title's. */
export function siteInitial(url: string, title: string): string {
  const source = hostOf(url) ?? title
  return source.match(/[\p{L}\p{N}]/u)?.[0]?.toLocaleUpperCase('uk') ?? '#'
}

/** «github.com» for the tile, the address itself when it has no host. */
export const siteLabel = (url: string): string => hostOf(url) ?? url
