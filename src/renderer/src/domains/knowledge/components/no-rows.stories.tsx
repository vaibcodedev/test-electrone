import type { Meta, StoryObj } from '@storybook/react-vite'
import { FAILED, LOADED, LOADING } from '../knowledge.fixtures'
import { NoRows } from './no-rows'

const meta = {
  title: 'Domains/Knowledge/NoRows',
  component: NoRows,
  args: { query: LOADED, children: 'Тут ще нічого немає.' }
} satisfies Meta<typeof NoRows>

export default meta
type Story = StoryObj<typeof meta>

export const EmptyPhrase: Story = {}
export const LoadingRows: Story = { args: { query: LOADING } }
export const LoadingChips: Story = { args: { query: LOADING, stubs: 'chips' } }
export const Failed: Story = { args: { query: FAILED } }
