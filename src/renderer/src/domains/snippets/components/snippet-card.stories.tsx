import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { SNIPPET, SNIPPET_EMPTY, SNIPPET_LONG } from '../snippets.fixtures'
import { snippetMenu } from '../model/menu'
import { SnippetCard } from './snippet-card'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Snippets/SnippetCard',
  component: SnippetCard,
  args: {
    item: SNIPPET,
    active: false,
    compact: false,
    onOpen: noop,
    onCopied: noop,
    menu: bindMenu(snippetMenu, SNIPPET, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SnippetCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Active: Story = { args: { active: true } }
export const NoCode: Story = { args: { item: SNIPPET_EMPTY } }
export const LongText: Story = { args: { item: SNIPPET_LONG } }
export const NeverCopied: Story = { args: { item: { ...SNIPPET, copyCount: 0 } } }
/** With a record open the grid shows only the header and footer. */
export const Compact: Story = { args: { compact: true } }
export const CompactActive: Story = { args: { compact: true, active: true } }
