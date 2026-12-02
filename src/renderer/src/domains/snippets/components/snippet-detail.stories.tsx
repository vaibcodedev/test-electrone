import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SNIPPET, SNIPPET_EMPTY } from '../snippets.fixtures'
import { SnippetDetail } from './snippet-detail'

const meta = {
  title: 'Domains/Snippets/SnippetDetail',
  component: SnippetDetail,
  args: { item: SNIPPET, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SnippetDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoCode: Story = { args: { item: SNIPPET_EMPTY } }
