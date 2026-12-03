import type { Meta, StoryObj } from '@storybook/react-vite'
import { CaseCover } from './case-cover'
import { CASE } from '../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Freelance/Portfolio/CaseCover',
  component: CaseCover,
  args: { c: CASE }
} satisfies Meta<typeof CaseCover>

export default meta
type Story = StoryObj<typeof meta>

/** Edit mode without a cover: the drop zone. */
export const EditNoCover: Story = { decorators: [inRecord(true)] }
/** Reading a case without a cover draws nothing. */
export const ViewNoCover: Story = { decorators: [inRecord(false)] }
