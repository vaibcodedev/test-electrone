import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Design } from '@shared/domain/designs'
import { RecordMode } from '@/components/common/record/record-mode'
import { DESIGN, DESIGN_BARE } from '../designs.fixtures'
import { DesignTitle } from './design-title'

function Stateful({ design, editing }: { design: Design; editing: boolean }): ReactElement {
  const [value, setValue] = useState(design.title)
  return (
    <RecordMode mode={{ editing, setEditing: () => undefined }}>
      <div className="w-120">
        <DesignTitle design={design} value={value} onChange={setValue} />
      </div>
    </RecordMode>
  )
}

const meta = {
  title: 'Domains/Designs/DesignTitle',
  component: Stateful,
  args: { design: DESIGN, editing: false }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Edit: Story = { args: { editing: true } }
/** Untitled: reading names it by its site or «Знімок …». */
export const UntitledView: Story = { args: { design: DESIGN_BARE } }
export const UntitledEdit: Story = { args: { design: DESIGN_BARE, editing: true } }
