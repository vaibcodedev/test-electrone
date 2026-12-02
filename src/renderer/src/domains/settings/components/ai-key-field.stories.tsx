import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { aiPreset } from '@shared/domain/ai'
import { AI_STATUS, AI_STATUS_OFF } from '../settings.fixtures'
import { AiKeyField } from './ai-key-field'

const meta = {
  title: 'Domains/Settings/AiKeyField',
  component: AiKeyField,
  args: { status: AI_STATUS, preset: aiPreset('gemini') },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AiKeyField>

export default meta
type Story = StoryObj<typeof meta>

/** Saved: «Ключ збережено ••••1a2b» with replace and delete. */
export const Saved: Story = {}
export const NoKey: Story = { args: { status: AI_STATUS_OFF } }
