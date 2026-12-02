import type { Meta, StoryObj } from '@storybook/react-vite'
import { MiniBars } from './mini-bars'
import type { MiniBarsPoint } from './mini-bars-model'

const points = (values: number[]): MiniBarsPoint[] =>
  values.map((value, i) => ({ label: `Тиждень ${i + 1}`, value }))

const meta = {
  title: 'Common/Data/MiniBars',
  component: MiniBars,
  args: {
    points: points([4, 9, 6, 12, 3, 8, 14, 11]),
    summary: 'Завдання: 4, 9, 6, 12, 3, 8, 14, 11'
  },
  decorators: [
    (Story) => (
      <div className="w-40">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MiniBars>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const ActiveInTheMiddle: Story = { args: { active: 3 } }
export const WithEmptyWeeks: Story = { args: { points: points([0, 0, 3, 0, 5, 0, 0, 2]) } }
export const FourWeeks: Story = { args: { points: points([2, 5, 1, 7]) } }
