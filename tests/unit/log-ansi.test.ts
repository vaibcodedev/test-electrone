import { describe, expect, it } from 'vitest'
import { applySgr, parseAnsi, PLAIN_STYLE } from '@/domains/dev/model/log-ansi'

const ESC = '\u001b'
const csi = (params: string, final = 'm'): string => `${ESC}[${params}${final}`

describe('parseAnsi: colours and attributes', () => {
  it('plain text is one segment in the plain style', () => {
    const line = parseAnsi('hello world')
    expect(line.plain).toBe('hello world')
    expect(line.segments).toEqual([{ text: 'hello world', style: PLAIN_STYLE }])
    expect(line.end).toBe(PLAIN_STYLE)
  })

  it('reads the 8 and 16 colours, foreground and background', () => {
    const line = parseAnsi(
      `${csi('31')}red${csi('0')} ${csi('92')}bright${csi('39')} ${csi('44')}bg`
    )
    expect(line.plain).toBe('red bright bg')
    expect(line.segments.map((s) => [s.text, s.style.fg, s.style.bg])).toEqual([
      ['red', 1, null],
      [' ', null, null],
      ['bright', 10, null],
      [' ', null, null],
      ['bg', null, 4]
    ])
  })

  it('reads bold, dim, italic, underline, strike and inverse, and their resets', () => {
    const on = parseAnsi(`${csi('1;2;3;4;7;9')}x`).segments[0].style
    expect(on).toMatchObject({
      bold: true,
      dim: true,
      italic: true,
      underline: true,
      inverse: true,
      strike: true
    })
    const off = applySgr(on, '22;23;24;27;29')
    expect(off).toEqual(PLAIN_STYLE)
  })

  it('an empty parameter list and 0 reset everything', () => {
    expect(applySgr({ ...PLAIN_STYLE, fg: 3, bold: true }, '')).toEqual(PLAIN_STYLE)
    expect(applySgr({ ...PLAIN_STYLE, fg: 3, bold: true }, '0')).toEqual(PLAIN_STYLE)
  })

  it('keeps the style across lines through `end`', () => {
    const first = parseAnsi(`${csi('33')}starts yellow`)
    expect(first.end.fg).toBe(3)
    const second = parseAnsi('still yellow', first.end)
    expect(second.segments[0].style.fg).toBe(3)
  })

  it('draws the first 16 colours of the 256 palette and drops the rest', () => {
    expect(parseAnsi(`${csi('38;5;9')}a`).segments[0].style.fg).toBe(9)
    expect(parseAnsi(`${csi('38;5;208')}a`).segments[0].style.fg).toBeNull()
    expect(parseAnsi(`${csi('48;5;4')}a`).segments[0].style.bg).toBe(4)
  })

  it('skips true colour parameters without eating the ones after them', () => {
    const style = parseAnsi(`${csi('38;2;10;20;30;1')}a`).segments[0].style
    expect(style.fg).toBeNull()
    expect(style.bold).toBe(true)
  })

  it('merges neighbouring text in the same style and ignores unknown codes', () => {
    const line = parseAnsi(`a${csi('1000')}b${csi('31')}${csi('31')}c`)
    expect(line.segments.map((s) => s.text)).toEqual(['ab', 'c'])
  })
})

describe('parseAnsi: other control sequences', () => {
  it('drops cursor moves, erasing and mode sequences', () => {
    expect(
      parseAnsi(`${csi('2', 'J')}${csi('1;1', 'H')}${csi('?25', 'l')}${csi('2', 'K')}ok`).plain
    ).toBe('ok')
  })

  it('drops window titles (BEL and ESC \\ terminated) and charset switches', () => {
    expect(parseAnsi(`${ESC}]0;my title\u0007text`).plain).toBe('text')
    expect(parseAnsi(`${ESC}]8;;http://x${ESC}\\link`).plain).toBe('link')
    expect(parseAnsi(`${ESC}(Btext`).plain).toBe('text')
  })

  it('an unfinished sequence at the end of the line disappears', () => {
    expect(parseAnsi(`text${ESC}[3`).plain).toBe('text')
    expect(parseAnsi(`text${ESC}`).plain).toBe('text')
    expect(parseAnsi(`text${ESC}]0;title without end`).plain).toBe('text')
  })

  it('drops control characters but keeps tabs', () => {
    expect(parseAnsi('a\u0007b\u0000c\u007fd\te').plain).toBe('abcd\te')
  })
})

describe('parseAnsi: safety', () => {
  it('markup is just text: nothing is built from it', () => {
    const html = '<img src=x onerror=alert(1)><script>alert(1)</script>'
    const line = parseAnsi(`${csi('31')}${html}`)
    expect(line.plain).toBe(html)
    expect(line.segments).toHaveLength(1)
    expect(line.segments[0].text).toBe(html)
  })

  it('colour indexes stay inside the palette whatever the input says', () => {
    for (const params of ['38;5;99999', '38;5;-1', '38;5;', '38', '48;5;16', '999999999999']) {
      const { fg, bg } = parseAnsi(`${csi(params)}x`).segments[0].style
      for (const c of [fg, bg]) expect(c === null || (c >= 0 && c <= 15)).toBe(true)
    }
  })

  it('a very long line is parsed in linear time', () => {
    const long = `${csi('32')}${'x'.repeat(2_000_000)}${csi('0')}`
    const started = performance.now()
    const line = parseAnsi(long)
    expect(line.plain.length).toBe(2_000_000)
    expect(performance.now() - started).toBeLessThan(1000)
  })

  it('a long run of escape starts does not blow up', () => {
    // ESC [ t alone is a sequence of its own, so a control character stands between the last one and the text.
    const nasty = `${ESC}[`.repeat(100_000) + '\u0001tail'
    const started = performance.now()
    expect(parseAnsi(nasty).plain).toBe('tail')
    expect(performance.now() - started).toBeLessThan(1000)
  })
})
