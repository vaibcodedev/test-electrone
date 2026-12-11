import { useState, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { ChevronDown, Copy, ExternalLink, KeyRound, SquareTerminal } from 'lucide-react'
import {
  CLIPBOARD_CLEAR_SECONDS,
  connectionString,
  type Credential
} from '@shared/domain/credentials'
import { cn } from '@/lib/utils'
import { hostOf } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { copySecret } from '../../../model/copy-secret'
import { openSshTerminal } from '../../../model/open-ssh'
import { primaryOf } from '../../../model/credential-view'

/**
 * The words of the action. In a narrow card (`@container/credential` under 24rem: 960 with the AI chat) only the
 * icon is left; the name stays (`aria-label` = the visible words) and the tooltip says it.
 */
function Labelled({
  text,
  hint,
  icon,
  ...props
}: { text: string; hint: string; icon: ReactNode } & Omit<
  ComponentProps<typeof Button>,
  'children' | 'variant' | 'size'
>): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="soft" size="xs" aria-label={text} data-credential-primary {...props}>
          {icon}
          <span className="hidden @sm/credential:inline">{text}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  )
}

/** «Термінал»: main opens ssh in a terminal window; while it starts the button spins and a click waits. */
function TerminalButton({ id }: { id: string }): ReactElement {
  const [opening, setOpening] = useState(false)
  return (
    <Labelled
      text="Термінал"
      hint="Відкрити SSH у терміналі — пароль вводиться там"
      icon={opening ? <Spinner /> : <SquareTerminal />}
      // aria-disabled, not disabled: the focus stays on the button while the window opens.
      aria-disabled={opening || undefined}
      onClick={async () => {
        if (opening) return
        setOpening(true)
        try {
          await openSshTerminal(id)
        } finally {
          setOpening(false)
        }
      }}
    />
  )
}

/** A database: the connection string without the password; the arrow — «Без пароля» / «З паролем» (main copies). */
function ConnectionButton({ item }: { item: Credential }): ReactElement {
  const copyPlain = (): void =>
    void copyText(connectionString(item), 'Рядок підключення скопійовано')
  return (
    <ButtonGroup className="max-w-full">
      <Labelled
        text="Скопіювати рядок"
        hint="Скопіювати рядок підключення без пароля"
        icon={<Copy />}
        className="min-w-0 shrink"
        onClick={copyPlain}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconAction label="Інші варіанти рядка підключення" variant="soft">
            <ChevronDown />
          </IconAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={copyPlain}>Без пароля</DropdownMenuItem>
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
}

/**
 * The card's one prominent action, by kind (`primaryOf`): a server — «Термінал», a database — the connection
 * string, an account or a domain — «Відкрити», an API key — «Скопіювати ключ», anything else with a password —
 * «Скопіювати пароль». Neutral `soft` (repeated cards never take the lime); secrets are copied by main only.
 */
export function PrimaryAction({
  item,
  className
}: {
  item: Credential
  className?: string
}): ReactElement | null {
  const kind = primaryOf(item)
  if (!kind) return null
  const wrap = (node: ReactElement): ReactElement => (
    <span className={cn('flex min-w-0', className)}>{node}</span>
  )
  switch (kind) {
    case 'terminal':
      return wrap(<TerminalButton id={item.id} />)
    case 'connection':
      return wrap(<ConnectionButton item={item} />)
    case 'open':
      return wrap(
        <Labelled
          text="Відкрити"
          hint={`Відкрити ${hostOf(item.url)}`}
          icon={<ExternalLink />}
          onClick={() => void openUrl(item.url)}
        />
      )
    case 'copyKey':
    case 'copyPassword': {
      const what = kind === 'copyKey' ? 'Ключ' : 'Пароль'
      return wrap(
        <Labelled
          text={`Скопіювати ${what.toLowerCase()}`}
          hint={`Буфер обміну очиститься через ${CLIPBOARD_CLEAR_SECONDS} с`}
          icon={<KeyRound />}
          onClick={() => void copySecret({ id: item.id, field: 'secret' }, what)}
        />
      )
    }
  }
}
