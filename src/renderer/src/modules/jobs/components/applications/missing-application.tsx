import { type ReactElement } from 'react'
import { FileUser, X } from 'lucide-react'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * `?open=` points at a vacancy that is gone (trash, deleted; «Назад» after deleting, an old pin): say so and
 * offer a way out instead of a skeleton that never ends.
 */
export function MissingApplication({ onClose }: { onClose: () => void }): ReactElement {
  return (
    <div className="flex h-full flex-col">
      <div className="flex justify-end border-b border-border px-4 py-2.5">
        <IconAction label="Закрити" size="icon-sm" onClick={onClose}>
          <X />
        </IconAction>
      </div>
      <EmptyState
        icon={FileUser}
        title="Вакансію не знайдено"
        hint="Можливо, її переміщено в кошик."
        cta={{ label: 'Закрити', onClick: onClose }}
        className="flex-1"
      />
    </div>
  )
}
