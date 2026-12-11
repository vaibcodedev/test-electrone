import type { Meta, StoryObj } from '@storybook/react-vite'
import { markEdited, withPhoneEdits } from '../../model/edits'
import { sectionViews } from '../../model/sections'
import {
  SAMPLE_EDITS,
  SAMPLE_SNAPSHOT,
  sampleEntry,
  sampleSection
} from '../../model/story-samples'
import { RecordScreen } from './record-screen'

const meta = {
  title: 'Mobile/RecordScreen',
  component: RecordScreen,
  args: { section: sampleSection('ideas'), entry: sampleEntry('ideas') }
} satisfies Meta<typeof RecordScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const Checklist: Story = {
  args: { section: sampleSection('checklists'), entry: sampleEntry('checklists') }
}

export const Debt: Story = {
  args: { section: sampleSection('debts'), entry: sampleEntry('debts') }
}

const edits = { entries: SAMPLE_EDITS, recent: [] }
const edited = markEdited(sectionViews(withPhoneEdits(SAMPLE_SNAPSHOT, edits)), edits).find(
  (v) => v.id === 'ideas'
)!

/** A change made on the phone shows over the record, marked «Зміна чекає на Vault». */
export const EditWaiting: Story = {
  args: { section: edited, entry: edited.groups[0].entries[0] }
}
