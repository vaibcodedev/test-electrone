import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PreviewText } from '@/components/common/record/preview-text'

describe('PreviewText', () => {
  it('draws code as a highlighted block and text as plain text', () => {
    const html = renderToStaticMarkup(
      createElement(PreviewText, {
        body: 'Додати:\n```js\nconst a = "bottom";\n```\nІ перевірити.'
      })
    )
    expect(html).toContain('Додати:')
    expect(html).toContain('hljs-keyword')
    expect(html).toContain('font-mono')
    expect(html).toContain('І перевірити.')
  })

  it('joins a row preview with the middle dot', () => {
    const html = renderToStaticMarkup(
      createElement(PreviewText, { body: 'Один\nДва', inline: true })
    )
    expect(html).toContain('Один · Два')
  })
})
