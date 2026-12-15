import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SalaryFields } from './'

const meta = {
  title: 'Domains/Jobs/Applications/SalaryFields',
  component: SalaryFields,
  args: { min: 4000, max: 5500, currency: 'USD', patch: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-md">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SalaryFields>

export default meta
type Story = StoryObj<typeof meta>

export const Range: Story = {}
export const Empty: Story = { args: { min: null, max: null } }
export const OnlyMin: Story = { args: { max: null } }
/** Min above max: the fields show the error. */
export const Inverted: Story = { args: { min: 6000, max: 4000 } }
