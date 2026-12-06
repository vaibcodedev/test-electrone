import type { ReactElement } from 'react'
import { Copy, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import type { Credential } from '@shared/domain/credentials'
import { useApiMutation } from '@/api/query'
import { hostOf } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * The access card's corner, before «⋯»: copy the main line, open the site; while the record is edited — the pencil
 * and «Видалити доступ» (asked first). No secret passes through here.
 */
export function CredentialActions({
  item,
  line,
  onEdit
}: {
  item: Credential
  line: string
  onEdit: () => void
}): ReactElement {
  const remove = useApiMutation('credentials', 'remove', { successMessage: 'Доступ видалено' })
  // An account's main line is its login (no cell of its own): the copy is named after it.
  const isLogin = item.kind === 'account' && !!item.login && line === item.login
  return (
    <>
      {line && (
        <IconAction
          label={isLogin ? 'Скопіювати логін' : 'Скопіювати головний рядок'}
          onClick={() => void copyText(line, isLogin ? 'Логін скопійовано' : undefined)}
        >
          <Copy />
        </IconAction>
      )}
      {item.url && item.kind !== 'account' && item.kind !== 'hosting' && (
        <IconAction label={`Відкрити ${hostOf(item.url)}`} onClick={() => void openUrl(item.url)}>
          <ExternalLink />
        </IconAction>
      )}
      <span data-edit-only className="flex items-center gap-1">
        <IconAction label="Змінити доступ" onClick={onEdit}>
          <Pencil />
        </IconAction>
        <Confirm
          title={`Видалити доступ «${item.label}»?`}
          description="Паролі й ключі буде видалено без можливості відновлення. Регулярний платіж, якщо є, залишиться у Фінансах."
          onConfirm={() => remove.mutate(item.id)}
        >
          <IconAction label="Видалити доступ" className="hover:text-destructive">
            <Trash2 />
          </IconAction>
        </Confirm>
      </span>
    </>
  )
}
