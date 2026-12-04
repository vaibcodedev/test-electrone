import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMenuHost } from '@/components/common/record-menu'
import { CASE, CASE_BARE } from '../../freelance.fixtures'
import { CaseRow } from './'

const LONG = 'Дуже довга назва кейсу, що не вміщується в рядок списку поруч із відкритим записом'

const meta = {
  title: 'Domains/Freelance/Portfolio/CaseRow',
  component: CaseRow,
  args: { c: CASE, active: false, onOpen: () => undefined },
  decorators: [
    // The list pane beside an open record.
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof CaseRow>

export default meta
type Story = StoryObj<typeof meta>

export const Coverless: Story = {}
export const Bare: Story = { args: { c: CASE_BARE } }
export const LongText: Story = {
  args: { c: { ...CASE, title: LONG, niche: LONG, stack: `${LONG}, React, Stripe` } }
}
/** The open case. */
export const Active: Story = { args: { active: true } }
