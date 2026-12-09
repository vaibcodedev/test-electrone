/**
 * `Markdown untrusted` — a model's text (AI chat, ШІ у фінпланах): a web picture never becomes an `<img>`, a web
 * link never an `href` (it opens only after the confirmation), `javascript:` / `data:` addresses are dropped, and a
 * record link (`vault:note/<id>`) still opens the record.
 */
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { hostOf, isWebUrl, untrustedUrl } from '@/lib/format/untrusted-url'
import { Markdown } from '@/components/common/editor/markdown'
import { TooltipProvider } from '@/components/ui/tooltip'

vi.stubGlobal('window', { vault: { rpc: async () => ({ ok: true, data: [] }) } })

const render = (source: string): string =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(TooltipProvider, null, createElement(Markdown, { source, untrusted: true }))
      )
    )
  )

const a = { tagName: 'a' }
const img = { tagName: 'img' }

/** The link's trigger: an `<a>` with the button role and a Tab stop, without `href`, around `label` (a regex). */
const trigger = (label: string): RegExp =>
  new RegExp(
    `<a(?![^>]*href=)(?=[^>]*role="button")(?=[^>]*tabindex="0")[^>]*data-untrusted-link[^>]*>${label}</a>`
  )

describe('untrustedUrl', () => {
  it('keeps record links and, for links and pictures, web addresses', () => {
    expect(untrustedUrl('vault:note/n1', 'href', a)).toBe('vault:note/n1')
    expect(untrustedUrl('https://evil.example/?d=secret', 'href', a)).toBe(
      'https://evil.example/?d=secret'
    )
    expect(untrustedUrl('http://x.example/a.png', 'src', img)).toBe('http://x.example/a.png')
    expect(untrustedUrl('mailto:me@example.com', 'href', a)).toBe('mailto:me@example.com')
  })

  it('drops javascript:, data:, file: and relative addresses, and web ones on other elements', () => {
    for (const url of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'data:image/png;base64,AAAA',
      'data:text/html,<script>1</script>',
      'file:///C:/Windows/win.ini',
      'vault-file://f/a.png',
      '/relative/path',
      '#hash',
      'vault:nope/1'
    ]) {
      expect(untrustedUrl(url, 'href', a), url).toBe('')
      expect(untrustedUrl(url, 'src', img), url).toBe('')
    }
    expect(untrustedUrl('https://x.example', 'cite', { tagName: 'blockquote' })).toBe('')
  })

  it('isWebUrl and hostOf', () => {
    expect(isWebUrl('https://a.example')).toBe(true)
    expect(isWebUrl('ftp://a.example')).toBe(false)
    expect(isWebUrl(undefined)).toBe(false)
    expect(hostOf('https://cdn.example.com/a.png?x=1')).toBe('cdn.example.com')
    expect(hostOf('not a url')).toBe('not a url')
    // What the confirmation shows in bold: the real host, punycode, without a «user@» part.
    expect(hostOf('https://bank.com.evil.com/login')).toBe('bank.com.evil.com')
    expect(hostOf('https://bank.com@evil.com/login')).toBe('evil.com')
    expect(hostOf('https://bank.com:pw@evil.com:8443/')).toBe('evil.com:8443')
    expect(hostOf('https://аpple.com/')).toBe('xn--pple-43d.com')
  })
})

describe('Markdown untrusted', () => {
  it('a web picture is a placeholder with its name and host: no <img>, no src', () => {
    const html = render('Ось ![схема](https://evil.example/p.png?d=secret) тут.')
    expect(html).not.toMatch(/<img/i)
    expect(html).not.toMatch(/\ssrc=/i)
    expect(html).toContain('Зображення «схема» з evil.example')
    expect(html).toContain('data-untrusted-image')
  })

  it('a web link is a button that asks first: no href', () => {
    const html = render('Дивіться [документацію](https://evil.example/?d=secret).')
    expect(html).not.toMatch(/href=/i)
    expect(html).toMatch(trigger('документацію'))
    // The dialog is not in the page until the click.
    expect(html).not.toContain('Відкрити посилання?')
  })

  it('javascript: and data: links and pictures are plain text', () => {
    const html = render(
      '[клік](javascript:alert(1)) і ![піксель](data:image/png;base64,AAAA) і [файл](file:///C:/a)'
    )
    expect(html).not.toMatch(/javascript:|data:image|file:/i)
    expect(html).not.toMatch(/<a[\s>]|<img|data-untrusted-link/i)
    expect(html).toContain('<span>клік</span>')
    expect(html).toContain('Зображення «піксель»')
  })

  it('a record link still opens the record', () => {
    const html = render('Це в нотатці [1](vault:note/n1).')
    expect(html).toMatch(/<a[^>]*href="#\/notes\?open=n1"[^>]*data-wikilink="live"/)
  })

  it('GFM autolinks — www. and a bare https:// — ask first too', () => {
    const html = render('Див. www.evil.example/a?d=1 і https://evil.example/b?d=2 тут.')
    expect(html).not.toMatch(/href=/i)
    expect(html.match(/data-untrusted-link/g)).toHaveLength(2)
  })

  it('reference links and pictures go the same way', () => {
    const html = render(
      '[док][r] і ![схема][p]\n\n[r]: https://evil.example/d?x=1\n[p]: https://evil.example/p.png?x=2'
    )
    expect(html).not.toMatch(/href=|<img|\ssrc=/i)
    expect(html).toMatch(trigger('док'))
    expect(html).toContain('Зображення «схема» з evil.example')
  })

  it('raw HTML is not rendered: no <img> or <a> from the text', () => {
    const html = render(
      'Ось <img src="https://evil.example/p.png?d=1"> і <a href="https://evil.example">x</a>'
    )
    expect(html).not.toMatch(/<img|<a[\s>]|data-untrusted/i)
  })

  it('a picture inside a link is plain text in one trigger, never a trigger in a trigger', () => {
    const html = render('[![схема](https://evil.example/p.png)](https://evil.example/l)')
    expect(html.match(/data-untrusted-link/g)).toHaveLength(1)
    expect(html).toMatch(trigger('.*Зображення «схема» з evil\\.example.*'))
    expect(html).not.toMatch(/<img|\ssrc=/i)
  })
})
