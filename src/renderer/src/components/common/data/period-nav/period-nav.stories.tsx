import type { Meta, StoryObj } from '@storybook/react-vite'
import { PeriodNav } from './'

/** «‹ | Сьогодні | ›» of the calendar page and a board's calendar view. */
const meta = {
  title: 'Common/Data/PeriodNav',
  component: PeriodNav,
  args: { onPrev: () => undefined, onToday: () => undefined, onNext: () => undefined }
} satisfies Meta<typeof PeriodNav>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** The calendar page binds ← T →: the labels and tooltips name them. */
export const WithKeys: Story = { args: { withKeys: true } }
