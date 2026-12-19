import type { Meta, StoryObj } from '@storybook/react-vite'
import { markEdited, withPhoneEdits } from '../../model/edits'
import { recordActions } from '../../model/record-actions'
import { findEntry, sectionViews } from '../../model/sections'
import { SAMPLE_MONEY_SNAPSHOT } from '../../model/story-samples-money'
import { SAMPLE_MORE_SNAPSHOT } from '../../model/story-samples-more'
import { RecordActions } from '../record-actions'
import {
  SAMPLE_EDITS,
  SAMPLE_SNAPSHOT,
  sampleEntry,
  sampleSection
} from '../../model/story-samples'
import { SAMPLE_WORK_SNAPSHOT } from '../../model/story-samples-work'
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

const money = sectionViews(SAMPLE_MONEY_SNAPSHOT).find((v) => v.id === 'income')!
const weeklyKey = 'ri-ri2@2026-12'

/** A regular income of a month: each payday received or expected, «Отримано» and «Редагувати». */
export const RegularIncomeMonth: Story = {
  args: {
    section: money,
    entry: findEntry(money, weeklyKey)!,
    children: <RecordActions actions={recordActions('income', weeklyKey, SAMPLE_MONEY_SNAPSHOT)} />
  }
}

const debts = sectionViews(SAMPLE_MORE_SNAPSHOT).find((v) => v.id === 'debts')!

/** A debt with its history, «Погашення», «Додати до боргу» and «Редагувати». */
export const DebtHistory: Story = {
  args: {
    section: debts,
    entry: findEntry(debts, 'd1')!,
    children: <RecordActions actions={recordActions('debts', 'd1', SAMPLE_MORE_SNAPSHOT)} />
  }
}

const income = sectionViews(SAMPLE_MORE_SNAPSHOT).find((v) => v.id === 'income')!

/** «Гроші на платформах»: the balance of one platform, «Виплата» from it. */
export const PlatformBalance: Story = {
  args: {
    section: income,
    entry: findEntry(income, 'pb-pl1')!,
    children: <RecordActions actions={recordActions('income', 'pb-pl1', SAMPLE_MORE_SNAPSHOT)} />
  }
}

const expenses = sectionViews(SAMPLE_MORE_SNAPSHOT).find((v) => v.id === 'expenses')!

/** A limit of «На життя» in the month. */
export const LivingLimit: Story = {
  args: { section: expenses, entry: findEntry(expenses, 'l-l1@2026-12')! }
}

const workView = (id: 'boards' | 'calendar' | 'jobs'): ReturnType<typeof sectionViews>[number] =>
  sectionViews(SAMPLE_WORK_SNAPSHOT).find((v) => v.id === id)!

/** A card: «Виконано», «Перенести», «Підзадача», «Редагувати»; its sub-tasks as a bar and a list to tick. */
export const Card: Story = {
  args: {
    section: workView('boards'),
    entry: findEntry(workView('boards'), 'k1')!,
    children: <RecordActions actions={recordActions('boards', 'k1', SAMPLE_WORK_SNAPSHOT)} />
  }
}

/** A repeating card: its rule in words. */
export const RepeatingCard: Story = {
  args: {
    section: workView('boards'),
    entry: findEntry(workView('boards'), 'k2')!,
    children: <RecordActions actions={recordActions('boards', 'k2', SAMPLE_WORK_SNAPSHOT)} />
  }
}

/** An event of the calendar: its repeat and reminders as words, «Редагувати». */
export const CalendarEvent: Story = {
  args: {
    section: workView('calendar'),
    entry: workView('calendar').groups[0].entries[0],
    children: (
      <RecordActions
        actions={recordActions(
          'calendar',
          workView('calendar').groups[0].entries[0].key,
          SAMPLE_WORK_SNAPSHOT
        )}
      />
    )
  }
}

/** A vacancy with its stage and «Етап». */
export const Vacancy: Story = {
  args: {
    section: workView('jobs'),
    entry: findEntry(workView('jobs'), 'a-a1')!,
    children: <RecordActions actions={recordActions('jobs', 'a-a1', SAMPLE_WORK_SNAPSHOT)} />
  }
}
