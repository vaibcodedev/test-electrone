import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PracticeAllDone } from './practice-all-done'

/** The end of a practice session: everything repeated. */
const meta = {
  title: 'Domains/Jobs/Practice/PracticeAllDone',
  component: PracticeAllDone,
  args: { busy: false, onExtra: () => undefined, onExit: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-center p-6">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PracticeAllDone>

export default meta
type Story = StoryObj<typeof meta>

export const AllDone: Story = {}
export const Busy: Story = { args: { busy: true } }
