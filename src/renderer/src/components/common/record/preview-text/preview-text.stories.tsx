import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PreviewText } from './'

const meta = {
  title: 'Common/Record/PreviewText',
  component: PreviewText,
  decorators: [
    (Story): ReactElement => (
      <div className="line-clamp-4 w-62 text-caption whitespace-pre-line text-muted-foreground">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PreviewText>

export default meta
type Story = StoryObj<typeof meta>

export const TextOnly: Story = {
  args: { body: 'Обгорнути hover-стилі в media-запит.\nПеревірити Tailwind.' }
}

export const TextAndCode: Story = {
  args: {
    body: 'Додати в CSS:\n```css\n@media (hover: hover) { a:hover { color: red } }\n```\nІ перевірити.'
  }
}

export const CodeOnly: Story = { args: { body: '```js\nconst a = "bottom";\n```' } }
