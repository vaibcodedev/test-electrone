import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LangDifficultyRow } from './lang-difficulty-row'
import { inRecord } from '@/lib/storybook/in-record'

const Cells = (): ReactElement => (
  <>
    <div className="text-body">Мова відповіді: українська</div>
    <div className="text-body">Складність: середня</div>
  </>
)

/** «Мова відповіді» / «Складність»: two columns while reading, wrapping segments while editing. */
const meta = {
  title: 'Domains/Jobs/Questions/LangDifficultyRow',
  component: LangDifficultyRow,
  args: { children: <Cells /> },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LangDifficultyRow>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
