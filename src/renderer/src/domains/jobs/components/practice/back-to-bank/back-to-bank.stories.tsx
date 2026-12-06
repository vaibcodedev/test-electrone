import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BackToBank } from './back-to-bank'

/** The way back from practice to the question bank. */
const meta = {
  title: 'Domains/Jobs/Practice/BackToBank',
  component: BackToBank,
  args: { onClick: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-center p-6">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BackToBank>

export default meta
type Story = StoryObj<typeof meta>

export const Back: Story = {}
