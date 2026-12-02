import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListItem } from './list-item'

const meta = {
  title: 'Common/Data/ListItem',
  component: ListItem,
  args: {
    onClick: () => undefined,
    children: (
      <>
        <div className="truncate text-body font-medium">Senior React Developer</div>
        <div className="text-caption text-muted-foreground">Acme · 25 листопада</div>
      </>
    )
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ListItem>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** The open record is drawn in ink. */
export const Active: Story = { args: { active: true } }

/** One long unbroken word wraps instead of widening the row. */
export const LongText: Story = {
  args: {
    children: (
      <div className="text-body">
        https://example.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
      </div>
    )
  }
}

/** `align="top"`: a grid card — content stretches to the full row height. */
export const GridCard: Story = {
  args: {
    align: 'top',
    className: 'h-40',
    children: (
      <>
        <div className="text-body font-medium">Нотатка</div>
        <div className="mt-auto text-caption text-muted-foreground">Підвал картки</div>
      </>
    )
  }
}
// The record menu («⋯» and right click) needs a bound definition from a module (`bindMenu`); see Common/RecordMenu.
