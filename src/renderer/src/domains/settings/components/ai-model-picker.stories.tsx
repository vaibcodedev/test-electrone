import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { aiPreset } from '@shared/domain/ai'
import { AiModelPicker } from './ai-model-picker'

const meta = {
  title: 'Domains/Settings/AiModelPicker',
  component: AiModelPicker,
  args: {
    id: 'model',
    preset: aiPreset('gemini'),
    value: '',
    canList: true,
    onChange: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AiModelPicker>

export default meta
type Story = StoryObj<typeof meta>

/** Empty value: the preset's recommended model. */
export const Recommended: Story = {}
export const CustomModel: Story = { args: { value: 'gemini-2.5-pro' } }
export const CannotList: Story = { args: { canList: false } }
