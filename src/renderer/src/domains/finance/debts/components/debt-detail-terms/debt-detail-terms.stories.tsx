import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { seeded } from '@/lib/storybook/seed'
import { DEBT_CARD, HISTORY } from '../debts.fixtures'
import { Terms } from './debt-detail-terms'

const meta = {
  title: 'Domains/Finance/Debts/DebtDetailTerms',
  component: Terms,
  args: { debt: DEBT_CARD, save: () => undefined },
  decorators: [seeded([[['debts', 'history', DEBT_CARD.id], HISTORY]])]
} satisfies Meta<typeof Terms>

export default meta
type Story = StoryObj<typeof meta>

const inMode = (editing: boolean): NonNullable<Story['render']> =>
  function Render(args): ReactElement {
    return (
      <RecordMode mode={{ editing, setEditing: () => undefined }}>
        <div className="w-130">
          <Terms {...args} />
        </div>
      </RecordMode>
    )
  }

export const View: Story = { render: inMode(false) }
export const Edit: Story = { render: inMode(true) }
