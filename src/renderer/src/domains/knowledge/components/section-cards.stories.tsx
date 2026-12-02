import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SectionCards } from './section-cards'

const meta = {
  title: 'Domains/Knowledge/SectionCards',
  component: SectionCards,
  args: { counts: { note: 24, claude: 12, snippet: 31, library: 8, fix: 5, bookmark: 40 } },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SectionCards>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Counts not loaded yet or the base is empty: the tiles show what goes into each section. */
export const Empty: Story = { args: { counts: undefined } }
