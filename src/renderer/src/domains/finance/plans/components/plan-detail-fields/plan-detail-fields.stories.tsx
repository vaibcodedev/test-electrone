import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import {
  PLAN_CUSHION,
  PLAN_PAYOFF,
  PLAN_SAVE,
  RESULT_CUSHION,
  RESULT_PAYOFF,
  RESULT_SAVE
} from '../plans.fixtures'
import { Fields } from './plan-detail-fields'

const meta = {
  title: 'Domains/Finance/Plans/PlanDetailFields',
  component: Fields,
  args: { p: PLAN_SAVE, r: RESULT_SAVE, base: 'UAH' }
} satisfies Meta<typeof Fields>

export default meta
type Story = StoryObj<typeof meta>

const inMode = (editing: boolean): NonNullable<Story['render']> =>
  function Render(args): ReactElement {
    return (
      <RecordMode mode={{ editing, setEditing: () => undefined }}>
        <div className="w-130">
          <Fields {...args} />
        </div>
      </RecordMode>
    )
  }

export const SaveView: Story = { render: inMode(false) }
export const SaveEdit: Story = { render: inMode(true) }
export const PayOffEdit: Story = {
  args: { p: PLAN_PAYOFF, r: RESULT_PAYOFF },
  render: inMode(true)
}
export const CushionEdit: Story = {
  args: { p: PLAN_CUSHION, r: RESULT_CUSHION },
  render: inMode(true)
}
