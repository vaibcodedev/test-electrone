import type { Meta, StoryObj } from '@storybook/react-vite'
import { MissingRecord } from './missing-record'

/** «Record missing» text of the vacancy pages. */
const meta = {
  title: 'Domains/Jobs/MissingRecord',
  component: MissingRecord,
  args: { children: 'Компанію видалено' }
} satisfies Meta<typeof MissingRecord>

export default meta
type Story = StoryObj<typeof meta>

export const Missing: Story = {}
