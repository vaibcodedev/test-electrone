import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BoardDot, BoardLabel } from './board-label'

/** A job site's colour dot and the dot with its (truncated) name. */
const meta = {
  title: 'Domains/Jobs/BoardLabel',
  component: BoardDot,
  args: { color: '#3b9dff' }
} satisfies Meta<typeof BoardDot>

export default meta
type Story = StoryObj<typeof meta>

export const DotSmall: Story = {}
export const DotMedium: Story = { args: { size: 'md' } }
export const DotNoColor: Story = { args: { color: null } }
export const Label: Story = {
  render: (): ReactElement => <BoardLabel board={{ name: 'Djinni', color: '#3b9dff' }} />
}
export const LabelLong: Story = {
  render: (): ReactElement => (
    <div className="w-32">
      <BoardLabel board={{ name: 'Дуже довга назва сайту вакансій', color: null }} />
    </div>
  )
}
