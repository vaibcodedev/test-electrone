import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { inRecord } from '@/lib/storybook/in-record'
import { useCredentialDraft } from '../../../hooks/use-credential-draft'
import { KIND_FORM } from '../../../model/credential-kinds'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { CredentialField } from './'

/** Every field of a server access, each drawn by its kind (text, port, secret, link…). */
const meta = {
  title: 'Domains/Crm/Credentials/CredentialField',
  decorators: [inRecord(true)],
  render: function Render(): ReactElement {
    const draft = useCredentialDraft(CREDENTIALS[1])
    return (
      <div className="grid max-w-2xl grid-cols-2 gap-3">
        {KIND_FORM.server.map((f) => (
          <CredentialField
            key={f.key}
            field={f}
            id={`s-${f.key}`}
            draft={draft}
            autoFocus={false}
          />
        ))}
      </div>
    )
  }
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const Server: Story = {}
