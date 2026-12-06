import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExtraPractice } from './extra-practice'

/** «Ще попрактикуватись»: extra questions after the session is done. */
const meta = {
  title: 'Domains/Jobs/Practice/ExtraPractice',
  component: ExtraPractice,
  args: { busy: false, onStart: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-center p-6">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExtraPractice>

export default meta
type Story = StoryObj<typeof meta>

export const Extra: Story = {}
export const Busy: Story = { args: { busy: true } }
