import type { ReactElement } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RestoreSecretsDialog } from './'

function Seed(): ReactElement {
  const client = useQueryClient()
  useState(() => client.setQueryData(['backup', 'secretsNotice', null], true))
  return <RestoreSecretsDialog />
}

const meta = {
  title: 'Domains/Settings/RestoreSecretsDialog',
  component: RestoreSecretsDialog
} satisfies Meta<typeof RestoreSecretsDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Right after restoring a backup from another computer. */
export const OtherComputer: Story = { render: (): ReactElement => <Seed /> }
