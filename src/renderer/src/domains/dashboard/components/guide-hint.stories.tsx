import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { GuideHint } from './guide-hint'

const meta = {
  title: 'Domains/Dashboard/GuideHint',
  component: GuideHint,
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GuideHint>

export default meta
type Story = StoryObj<typeof meta>

/** Shown until dismissed (the choice is kept in localStorage). */
export const Default: Story = {}
