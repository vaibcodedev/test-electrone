import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { FIX, FIX_EMPTY, FIX_LONG, FIX_OPEN } from '../../fixes.fixtures'
import { fixMenu } from '../../model/menu'
import { FixRow } from './'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Fixes/FixRow',
  component: FixRow,
  args: { fix: FIX, active: false, onOpen: noop, menu: bindMenu(fixMenu, FIX, { onOpen: noop }) },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FixRow>

export default meta
type Story = StoryObj<typeof meta>

export const Resolved: Story = {}
/** Only the unresolved state is marked, as a badge. */
export const Unresolved: Story = { args: { fix: FIX_OPEN } }
export const Active: Story = { args: { active: true } }
export const NearlyEmpty: Story = { args: { fix: FIX_EMPTY } }
export const LongText: Story = { args: { fix: FIX_LONG } }
/** An open row without text: the same words, on ink. */
export const NearlyEmptyActive: Story = { args: { fix: FIX_EMPTY, active: true } }
