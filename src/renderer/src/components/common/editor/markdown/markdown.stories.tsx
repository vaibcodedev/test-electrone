import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Markdown } from './markdown'

const SOURCE = `# Нотатки зустрічі

Обговорили **терміни** та _ризики_ для Редизайн кабінету.

- Підготувати макети
- [x] Погодити бюджет
- [ ] Надіслати договір

> Важливо: дедлайн — кінець місяця.

| Етап | Тиждень |
| --- | --- |
| Дизайн | 1–2 |
| Розробка | 3–5 |

Посилання: [Документація](https://example.com/docs) і \`inline code\`.

\`\`\`ts
const total = items.length
\`\`\`
`

const meta = {
  title: 'Common/Editor/Markdown',
  component: Markdown,
  args: { source: SOURCE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Markdown>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
/**
 * Text written by a model: a web link asks before opening (the whole address in the dialog), a picture never loads —
 * its description and host instead; `javascript:` is plain text.
 */
export const Untrusted: Story = {
  args: {
    source:
      'Дивіться [документацію](https://example.com/docs) і ![схема](https://example.com/a.png).\n\n[Небезпечне](javascript:alert(1)) посилання — лише текст.',
    untrusted: true
  }
}
export const Empty: Story = { args: { source: '' } }
