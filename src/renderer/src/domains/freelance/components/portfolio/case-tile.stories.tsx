import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMenuHost } from '@/components/common/record-menu'
import { CASE, CASE_BARE } from '../freelance.fixtures'
import { CaseTile } from './case-tile'

const LONG = 'Дуже довга назва кейсу, що не вміщується в два рядки плитки портфоліо й обрізається'

const meta = {
  title: 'Domains/Freelance/Portfolio/CaseTile',
  component: CaseTile,
  args: { c: CASE, active: false, onOpen: () => undefined },
  decorators: [
    // One grid column (the page's grid starts at 220 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof CaseTile>

export default meta
type Story = StoryObj<typeof meta>

/** No screenshot: the case's own words in the frame. */
export const Coverless: Story = {}
/** The cover file is gone: the same words instead of a broken picture. */
export const MissingCover: Story = { args: { c: { ...CASE, coverPath: 'files/gone.png' } } }
export const Bare: Story = { args: { c: CASE_BARE } }
export const LongText: Story = {
  args: { c: { ...CASE, title: LONG, niche: LONG, stack: `${LONG}, React, Stripe` } }
}
/** Open beside the grid. */
export const Active: Story = { args: { active: true } }
