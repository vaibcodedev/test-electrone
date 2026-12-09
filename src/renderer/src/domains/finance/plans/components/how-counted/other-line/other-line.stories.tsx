import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { OtherLine } from './'

const meta = {
  title: 'Domains/Finance/Plans/OtherLine',
  component: OtherLine,
  args: {
    value: 3_000,
    f: FORECAST,
    settings: CONTEXT.settings,
    suggestions: FORECAST.other.suggestions,
    onCount: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <ul className="w-130">
        <Story />
      </ul>
    )
  ]
} satisfies Meta<typeof OtherLine>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoSuggestions: Story = { args: { suggestions: [] } }
