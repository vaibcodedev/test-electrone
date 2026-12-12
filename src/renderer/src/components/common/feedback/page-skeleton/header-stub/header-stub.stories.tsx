import type { Meta, StoryObj } from '@storybook/react-vite'
import { HeaderStub } from './header-stub'

const meta = {
  title: 'Common/Feedback/HeaderStub',
  component: HeaderStub,
  args: { shape: { filters: { chips: 4, tags: true } } }
} satisfies Meta<typeof HeaderStub>

export default meta
type Story = StoryObj<typeof meta>

/** A list page: title, subtitle, one button and the filter row. */
export const ListPage: Story = {}

/** No subtitle and no filters (Кошик, Дошки): just the title row. */
export const TitleOnly: Story = { args: { shape: { header: { subtitle: false, actions: 0 } } } }

/** Search only (`chips: 0`), two buttons. */
export const SearchOnly: Story = {
  args: { shape: { header: { actions: 2 }, filters: { chips: 0 } } }
}

/** Summary tiles over the list (Клієнти й проєкти): title, two buttons, four tiles, the filter row. */
export const WithStats: Story = {
  args: { shape: { header: { subtitle: false, actions: 2, stats: 4 }, filters: { chips: 2 } } }
}
