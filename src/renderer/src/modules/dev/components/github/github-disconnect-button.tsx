import type { ReactElement } from 'react'
import { Unplug } from 'lucide-react'
import { useApiMutation } from '@/lib/query'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/confirm'

/** «Відключити» with its confirmation (GitHub page header, Settings → GitHub). */
export function GithubDisconnectButton({ size }: { size?: 'sm' }): ReactElement {
  const disconnect = useApiMutation('github', 'setToken', { successMessage: 'GitHub відключено' })
  return (
    <Confirm
      title="Відключити GitHub?"
      description="Токен буде видалено з Vault. На GitHub його можна відкликати окремо."
      confirmLabel="Відключити"
      onConfirm={() => disconnect.mutate({ token: '' })}
    >
      <Button variant="ghost" size={size}>
        <Unplug /> Відключити
      </Button>
    </Confirm>
  )
}
