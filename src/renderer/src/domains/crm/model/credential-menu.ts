import { toast } from 'sonner'
import {
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Pencil,
  ShieldCheck,
  SquareTerminal,
  Terminal,
  Trash2
} from 'lucide-react'
import { connectionString, sshCommand, type Credential } from '@shared/domain/credentials'
import { api } from '@/api/client'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { reportError } from '@/api/errors'
import { copyText } from '@/components/common/actions/copy-text'
import { defineRecordMenu } from '@/components/common/record-menu'
import { copySecret } from './copy-secret'
import { openSshTerminal } from './open-ssh'
import { lineCopy, URL_ACTION } from './credential-view'

/** The 2FA code only when chosen: main computes it, the key never leaves main. */
async function copyTotp(id: string): Promise<void> {
  try {
    const { code } = await api.credentials.totp(id)
    await copyText(code, 'Код 2FA скопійовано')
  } catch (e) {
    toast.error('Код 2FA зараз недоступний')
    reportError(e, 'credential-menu:totp')
  }
}

/**
 * An access card's right click and «⋯»: every action of the access, the kind's own first (terminal, connection
 * string, the link by kind — «Відкрити панель провайдера», «Відкрити консоль»), then the copies of its fields.
 * Secrets go through main exactly like the fields' buttons (never through the renderer, cleared after 30 s) and
 * nothing is asked for before an item is chosen. «Змінити» and «Видалити доступ» (asked first) only while the record
 * is being edited — deleting lives only here, not as a bin on every card.
 */
export const credentialMenu = defineRecordMenu<
  Credential,
  { editing: boolean; onEdit: () => void }
>({
  title: (c) => c.label,
  useGroups(c, { editing, onEdit }) {
    const remove = useApiMutation('credentials', 'remove', { successMessage: 'Доступ видалено' })
    const url = c.url.trim()
    const login = c.login.trim()
    const line = lineCopy(c)
    return {
      open: [
        c.kind === 'server' &&
          !!c.fields.host && {
            label: 'Відкрити в терміналі',
            icon: SquareTerminal,
            run: () => void openSshTerminal(c.id)
          },
        c.kind === 'server' &&
          !!c.fields.host && {
            label: 'Копіювати команду SSH',
            icon: Terminal,
            run: () => void copyText(sshCommand(c), 'Команду SSH скопійовано')
          },
        c.kind === 'database' &&
          !!c.fields.host && {
            label: 'Копіювати рядок підключення',
            icon: Database,
            run: () => void copyText(connectionString(c), 'Рядок підключення скопійовано')
          },
        c.kind === 'database' &&
          !!c.fields.host &&
          c.hasSecret && {
            label: 'Копіювати рядок із паролем',
            icon: KeyRound,
            run: () =>
              void copySecret({ id: c.id, field: 'connectionWithPassword' }, 'Рядок із паролем')
          },
        !!url && { label: URL_ACTION[c.kind], icon: ExternalLink, run: () => void openUrl(url) },
        // The main line's value (address, domain, a field of «Інше») when it isn't the login below.
        !!line &&
          line.value !== login && {
            label: line.label.replace('Скопіювати', 'Копіювати'),
            icon: Copy,
            run: () => void copyText(line.value, line.done)
          },
        !!login && {
          label: 'Копіювати логін',
          icon: Copy,
          run: () => void copyText(login, 'Логін скопійовано')
        },
        c.hasSecret && {
          label: c.kind === 'apiKey' ? 'Копіювати ключ' : 'Копіювати пароль',
          icon: KeyRound,
          run: () =>
            void copySecret({ id: c.id, field: 'secret' }, c.kind === 'apiKey' ? 'Ключ' : 'Пароль')
        },
        c.secretsSet.includes('totp') && {
          label: 'Копіювати код 2FA',
          icon: ShieldCheck,
          run: () => void copyTotp(c.id)
        }
      ],
      state: [editing && { label: 'Змінити', icon: Pencil, run: onEdit }],
      danger: [
        editing && {
          label: 'Видалити доступ',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: `Видалити доступ «${c.label}»?`,
            description:
              'Паролі й ключі буде видалено без можливості відновлення. Регулярний платіж, якщо є, залишиться у Фінансах.',
            confirmLabel: 'Видалити'
          },
          run: () => remove.mutate(c.id)
        }
      ]
    }
  }
})
