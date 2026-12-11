import type { Meta, StoryObj } from '@storybook/react-vite'
import { MonthSwitch } from './month-switch'

const meta = {
  title: 'Mobile/MonthSwitch',
  component: MonthSwitch,
  args: { value: '2026-12', months: ['2026-12', '2026-11', '2026-10'], onChange: () => undefined }
} satisfies Meta<typeof MonthSwitch>

export default meta
type Story = StoryObj<typeof meta>

/** The newest month: «вперед» and the middle button are off. */
export const Newest: Story = {}

export const Earlier: Story = { args: { value: '2026-11' } }
