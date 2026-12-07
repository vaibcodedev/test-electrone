import { useState, type ReactElement } from 'react'
import { ChevronDown, Copy, ExternalLink, SquareTerminal, Terminal } from 'lucide-react'
import { connectionString, sshCommand, type Credential } from '@shared/domain/credentials'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { copySecret } from '../../../model/copy-secret'
import { openSshTerminal } from '../../../model/open-ssh'
import { IconAction } from '@/components/common/actions/icon-action'

/** «Відкрити в терміналі»: main opens ssh in a terminal window; a second click while it starts does nothing. */
function OpenSshButton({ id }: { id: string }): ReactElement {
  const [opening, setOpening] = useState(false)
  const open = async (): Promise<void> => {
    setOpening(true)
    try {
      await openSshTerminal(id)
    } finally {
      setOpening(false)
    }
  }
  return (
    <Button variant="soft" size="xs" disabled={opening} onClick={() => void open()}>
      <SquareTerminal /> Відкрити в терміналі
    </Button>
  )
}

/** The kind's quick actions: the SSH command, the DB string (with the password from the menu), the site. */
export function QuickActions({ item }: { item: Credential }): ReactElement | null {
  const site = (item.kind === 'account' || item.kind === 'hosting') && item.url
  if (item.kind === 'server' && item.fields.host)
    return (
      <>
        <OpenSshButton id={item.id} />
        <Button
          variant="soft"
          size="xs"
          onClick={() => void copyText(sshCommand(item), 'Команду SSH скопійовано')}
        >
          <Terminal /> Скопіювати команду SSH
        </Button>
      </>
    )
  if (item.kind === 'database' && item.fields.host)
    return (
      // Never wider than the card: in a narrow one (960 with the AI chat) the pair stuck out by 6px and the whole
      // project page scrolled sideways; the label truncates instead.
      <ButtonGroup className="max-w-full">
        <Button
          variant="soft"
          size="xs"
          className="min-w-0 shrink"
          title="Скопіювати рядок підключення"
          onClick={() => void copyText(connectionString(item), 'Рядок підключення скопійовано')}
        >
          <Copy /> <span className="truncate">Скопіювати рядок підключення</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconAction label="Інші варіанти рядка підключення" variant="soft">
              <ChevronDown />
            </IconAction>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem
                onSelect={() =>
                  void copyText(connectionString(item), 'Рядок підключення скопійовано')
                }
              >
                Без пароля
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!item.hasSecret}
                onSelect={() =>
                  void copySecret(
                    { id: item.id, field: 'connectionWithPassword' },
                    'Рядок із паролем'
                  )
                }
              >
                З паролем
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
    )
  if (site)
    return (
      <Button variant="soft" size="xs" onClick={() => void openUrl(item.url)}>
        <ExternalLink /> Відкрити сайт
      </Button>
    )
  return null
}
