import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CredentialKind } from '@shared/domain/credentials'
import { KindPicker } from './kind-picker'

const meta = {
  title: 'Domains/Crm/Credentials/KindPicker',
  component: KindPicker,
  args: { value: 'server', onChange: () => undefined }
} satisfies Meta<typeof KindPicker>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<CredentialKind | null>(null)
  return <KindPicker value={value} onChange={setValue} />
}

export const Selected: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
