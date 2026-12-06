import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LanguageSuggestion } from './language-suggestion'
import { inRecord } from '@/lib/storybook/in-record'

/** «Схоже на JSON — Перемкнути»: offered under a code editor only while editing. */
const meta = {
  title: 'Common/Editor/LanguageSuggestion',
  component: LanguageSuggestion,
  args: {
    code: '{ "name": "vault", "version": "1.0.0" }',
    language: 'text',
    languages: ['text', 'json', 'typescript'],
    onSwitch: () => undefined
  },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LanguageSuggestion>

export default meta
type Story = StoryObj<typeof meta>

export const Suggest: Story = {}
/** The language already matches: nothing is shown. */
export const Matching: Story = { args: { language: 'json' } }
/** Reading: switching changes the record, so it is not offered. */
export const View: Story = { decorators: [inRecord(false)] }
