import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BoardDot } from './board-label'
import { MissingRecord } from './missing-record'
import { RecordLink } from './record-link'

/** Tiny blocks shared by the vacancy pages: a site's colour dot, «record missing» text, a link to a record. */
const meta = {
  title: 'Domains/Jobs/SmallBlocks',
  component: BoardDot,
  args: { color: '#3b9dff' }
} satisfies Meta<typeof BoardDot>

export default meta
type Story = StoryObj<typeof meta>

export const DotSmall: Story = {}
export const DotMedium: Story = { args: { size: 'md' } }
export const DotNoColor: Story = { args: { color: null } }
export const Missing: Story = {
  render: (): ReactElement => <MissingRecord>Компанію видалено</MissingRecord>
}
export const Link: Story = {
  render: (): ReactElement => <RecordLink label="Northwind Studio" onClick={() => undefined} />
}
export const LinkLong: Story = {
  render: (): ReactElement => (
    <div className="w-48">
      <RecordLink
        label="Міжнародна технологічна корпорація «Горизонт-Плюс»"
        onClick={() => undefined}
      />
    </div>
  )
}
