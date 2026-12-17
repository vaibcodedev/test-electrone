/** textPreview: what a tile or a row shows of a markdown text. */
import { describe, expect, it } from 'vitest'
import { textPreview, textPreviewLine } from '@/lib/format/text-preview'

describe('textPreview', () => {
  it('plain lines, markdown stripped, list items kept apart', () => {
    expect(textPreview('## План\n\n- **Перший** крок\n- другий `код`\n\nКінець.').lines).toEqual([
      'План',
      '• Перший крок',
      '• другий код',
      'Кінець.'
    ])
  })

  it('drops a first heading or line that repeats the title', () => {
    expect(textPreview('# Чекліст: сайт\nТекст', 'Чекліст: сайт').lines).toEqual(['Текст'])
    expect(textPreview('чекліст: сайт:\nТекст', 'Чекліст: сайт').lines).toEqual(['Текст'])
    // Only the first line: the same words later are text.
    expect(textPreview('Вступ\nЧекліст', 'Чекліст').lines).toEqual(['Вступ', 'Чекліст'])
  })

  it('tasks: «Готово N з M», the open ones first', () => {
    const p = textPreview(
      '# Сайт\n- [x] Визначити мету\n- [ ] Вибрати домен\n- [X] Хостинг\n- [ ] Дизайн',
      'Сайт'
    )
    expect(p.tasks).toEqual({ done: 2, total: 4 })
    expect(p.lines).toEqual(['Готово 2 з 4', '• Вибрати домен', '• Дизайн'])
  })

  it('skips code blocks and empty text', () => {
    expect(textPreview('```js\nconst a = 1\n```\nПісля').lines).toEqual(['Після'])
    expect(textPreview('').lines).toEqual([])
  })

  it('shows the code when a text is only a code block', () => {
    expect(textPreview('```js\nconst a = "bottom";\n```').lines).toEqual(['const a = "bottom";'])
    expect(textPreview('```\nnpm i\nnpm run build\n```').lines).toEqual(['npm i', 'npm run build'])
    // Text beside the code wins: the code stays out of the preview.
    expect(textPreview('```js\nconst a = 1\n```\nПісля').lines).toEqual(['Після'])
  })

  it('keeps code lines apart from text lines in reading order', () => {
    expect(textPreview('Додати:\n```css\na { color: red }\n```\nІ перевірити.').parts).toEqual([
      { text: 'Додати:', code: false },
      { text: 'a { color: red }', code: true, lang: 'css' },
      { text: 'І перевірити.', code: false }
    ])
  })

  it('one line for a list row', () => {
    expect(textPreviewLine('- [ ] a\n- [x] b')).toBe('Готово 1 з 2 · a')
  })
})
