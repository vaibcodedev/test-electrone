import type { Meta, StoryObj } from '@storybook/react-vite'
import { sampleEntry } from '../../model/story-samples'
import { EntryCard } from './entry-card'

const meta = {
  title: 'Mobile/EntryCard',
  component: EntryCard,
  args: { href: '#/s/ideas/i1', entry: sampleEntry('ideas') }
} satisfies Meta<typeof EntryCard>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const Checklist: Story = { args: { entry: sampleEntry('checklists') } }

export const Bookmark: Story = { args: { entry: sampleEntry('bookmarks') } }

export const Debt: Story = { args: { entry: sampleEntry('debts') } }
