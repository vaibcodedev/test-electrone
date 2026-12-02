import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { ITEMS } from './checklists.fixtures'
import { SectionTitle } from './section-title'

const meta = {
  title: 'Domains/Checklists/SectionTitle',
  component: SectionTitle,
  args: { section: 'Перед релізом', items: ITEMS.slice(0, 3) }
} satisfies Meta<typeof SectionTitle>

export default meta
type Story = StoryObj<typeof meta>

const inMode = (editing: boolean): NonNullable<Story['render']> =>
  function Render(args): ReactElement {
    return (
      <RecordMode mode={{ editing, setEditing: () => undefined }}>
        <div className="w-96">
          <SectionTitle {...args} />
        </div>
      </RecordMode>
    )
  }

export const View: Story = { render: inMode(false) }
export const Edit: Story = { render: inMode(true) }
export const NoSection: Story = { args: { section: '' }, render: inMode(false) }
export const NoSectionEdit: Story = { args: { section: '' }, render: inMode(true) }
