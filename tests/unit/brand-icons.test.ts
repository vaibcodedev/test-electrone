/**
 * Built-in site icons (Simple Icons, CC0): the generated table matches its script, a host finds its service by its own
 * domain or a subdomain only, and every brand colour gets a glyph colour that reads on it.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import {
  buildBrandIconsSource,
  collectBrandRows,
  OUTPUT
} from '../../scripts/build-brand-icons.mjs'
import { BRAND_ICON_ROWS } from '@/domains/bookmarks/model/brand-icons.generated'
import { brandIconFor, brandInk, inkContrast } from '@/domains/bookmarks/model/brand-icon'

describe('brand-icons.generated.ts', () => {
  it('is exactly what scripts/build-brand-icons.mjs produces (not edited by hand)', () => {
    expect(readFileSync(OUTPUT, 'utf8')).toBe(buildBrandIconsSource())
  })

  it('has every service from the curated list in Simple Icons, a domain once, and a small size', () => {
    expect(collectBrandRows().skipped).toEqual([])
    const domains = BRAND_ICON_ROWS.flatMap((r) => r[0])
    expect(new Set(domains).size).toBe(domains.length)
    expect(domains.length).toBeGreaterThanOrEqual(250)
    for (const [list, title, hex, path] of BRAND_ICON_ROWS) {
      expect(list.length).toBeGreaterThan(0)
      expect(title).not.toBe('')
      expect(hex).toMatch(/^[0-9a-f]{6}$/)
      expect(path).toMatch(/^[Mm][-\d.,\sA-Za-z]+$/)
    }
    expect(Buffer.byteLength(readFileSync(OUTPUT, 'utf8'))).toBeLessThan(260 * 1024)
  })
})

describe('brandIconFor', () => {
  it('finds a service by its domain, with or without www, scheme, port, path and case', () => {
    expect(brandIconFor('https://github.com/vercel/next.js')?.title).toBe('GitHub')
    expect(brandIconFor('https://www.GitHub.com/')?.title).toBe('GitHub')
    expect(brandIconFor('github.com')?.title).toBe('GitHub')
    expect(brandIconFor('http://github.com:8080/x?y=1#z')?.title).toBe('GitHub')
    expect(brandIconFor('https://github.com./')?.title).toBe('GitHub')
    expect(brandIconFor('https://binance.com')?.title).toBe('Binance')
    expect(brandIconFor('https://youtu.be/abc')?.title).toBe('YouTube')
    expect(brandIconFor('https://twitter.com/x')?.title).toBe(
      brandIconFor('https://x.com/y')?.title
    )
  })

  it('takes any subdomain, and the narrowest listed domain wins', () => {
    expect(brandIconFor('https://gist.github.com/a')?.title).toBe('GitHub')
    expect(brandIconFor('https://m.youtube.com/watch')?.title).toBe('YouTube')
    expect(brandIconFor('https://www.google.com/search?q=1')?.title).toBe('Google')
    expect(brandIconFor('https://mail.google.com/mail')?.title).toBe('Gmail')
    expect(brandIconFor('https://a.b.mail.google.com/')?.title).toBe('Gmail')
    expect(brandIconFor('https://drive.google.com/')?.title).toBe('Google Drive')
    expect(brandIconFor('https://developer.mozilla.org/docs')?.title).toBe('MDN Web Docs')
    expect(brandIconFor('https://support.mozilla.org/')?.title).toBe('Mozilla')
    expect(brandIconFor('https://foo.medium.com/post')?.title).toBe('Medium')
  })

  it('does not take look-alikes, other tlds or a bare tld', () => {
    for (const url of [
      'https://notgithub.com',
      'https://github.com.evil.com',
      'https://evil.com/github.com',
      'https://evil.com/?u=https://github.com',
      'https://github.com@evil.com/',
      'https://github.co',
      'https://github.org',
      'https://xgoogle.com',
      'https://my-binance.com',
      'https://com',
      'https://localhost',
      'https://127.0.0.1/'
    ])
      expect(brandIconFor(url), url).toBeNull()
  })

  it('returns null for bad addresses', () => {
    for (const bad of ['', '   ', 'not a url', 'https://', 'javascript:alert(1)'])
      expect(brandIconFor(bad), bad).toBeNull()
  })

  it('gives every service a glyph colour that reads on its brand colour (≥ 4.5:1)', () => {
    for (const [, title, hex] of BRAND_ICON_ROWS) {
      const ink = brandInk(hex)
      expect(inkContrast(ink, hex), title).toBeGreaterThanOrEqual(4.5)
    }
    expect(brandInk('000000')).toBe('#ffffff')
    expect(brandInk('ffffff')).toBe('#000000')
    expect(brandInk('fffc00')).toBe('#000000')
    expect(brandInk('4285f4')).toBe('#000000')
    expect(brandIconFor('https://binance.com')?.background).toBe('#f0b90b')
  })
})
