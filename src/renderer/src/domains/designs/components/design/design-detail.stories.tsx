import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DESIGN } from '../designs.fixtures'
import { DesignDetail } from './design-detail'

const meta = {
  title: 'Domains/Designs/DesignDetail',
  component: DesignDetail,
  args: { id: DESIGN.id, onClose: () => undefined },
  decorators: [
    seeded([[['designs', 'get', DESIGN.id], DESIGN]]),
    (Story): ReactElement => (
      <div className="h-190 w-225 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignDetail>

export default meta
type Story = StoryObj<typeof meta>

/** Loads the design by id from the (seeded) query cache. */
export const Loaded: Story = {}
