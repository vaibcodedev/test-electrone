import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from './settings-section'

/** A settings section: a card with a header and a column of rows (title and hint left, control right). */
const meta = {
  title: 'Common/Form/SettingsSection',
  component: SettingsSection,
  args: {
    title: 'Загальні',
    hint: 'Поведінка застосунку при запуску',
    children: [
      <SettingsRow key="a" label="Запускати разом із Windows" hint="Vault стартує згорнутим у трей">
        {(id) => <Switch id={id} />}
      </SettingsRow>,
      <SettingsRow key="b" label="Папка даних" hint="%APPDATA%/Vault">
        <Button variant="subtle" size="sm">
          Показати
        </Button>
      </SettingsRow>
    ]
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-[36rem]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SettingsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Section: Story = {}
export const WithAction: Story = {
  args: {
    action: (
      <Button variant="subtle" size="xs">
        Показати все
      </Button>
    )
  }
}
