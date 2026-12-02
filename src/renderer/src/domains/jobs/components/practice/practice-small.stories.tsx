import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BackToBank } from './back-to-bank'
import { ExtraPractice } from './extra-practice'
import { PracticeAllDone } from './practice-all-done'

/** The end-of-session pieces of the practice mode. */
const meta = {
  title: 'Domains/Jobs/Practice/AllDone',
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
export const AllDoneBusy: Story = { args: { busy: true } }
export const Extra: Story = {
  render: (): ReactElement => <ExtraPractice busy={false} onStart={() => undefined} />
}
export const Back: Story = {
  render: (): ReactElement => <BackToBank onClick={() => undefined} />
}
