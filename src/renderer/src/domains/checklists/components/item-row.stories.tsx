import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { ITEMS } from './checklists.fixtures'
import { ItemRow } from './item-row'

const meta = {
  title: 'Domains/Checklists/ItemRow',
  component: ItemRow,
  args: { item: ITEMS[1], isRun: true }
} satisfies Meta<typeof ItemRow>

export default meta
type Story = StoryObj<typeof meta>

const inMode = (editing: boolean): NonNullable<Story['render']> =>
  function Render(args): ReactElement {
    return (
      <RecordMode mode={{ editing, setEditing: () => undefined }}>
        <ul className="w-120">
          <ItemRow {...args} />
        </ul>
      </RecordMode>
    )
  }

export const RunView: Story = { render: inMode(false) }
export const RunDone: Story = { args: { item: ITEMS[0] }, render: inMode(false) }
export const TemplateView: Story = { args: { isRun: false }, render: inMode(false) }
export const TemplateEdit: Story = { args: { isRun: false }, render: inMode(true) }
export const LongText: Story = {
  args: {
    item: {
      ...ITEMS[2],
      text: 'Дуже довгий пункт, який займає кілька рядків і перевіряє, як текст переноситься у вузькому рядку списку',
      hint: 'Довга підказка під пунктом теж має обрізатися, а не ламати рядок'
    }
  },
  render: inMode(false)
}
