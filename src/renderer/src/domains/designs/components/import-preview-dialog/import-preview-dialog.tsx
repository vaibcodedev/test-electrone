import type { ReactElement } from 'react'
import { plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { ImportPreviewDialogProps } from '../../model/import-preview'

/**
 * «Додати картинку?» before a paste or a picked file is imported: one picture big with its size, several as a grid.
 */
export function ImportPreviewDialog({
  shown,
  open,
  confirmLabel,
  onCancel,
  onConfirm
}: ImportPreviewDialogProps): ReactElement {
  const n = shown?.previews.length ?? 0
  const one = shown?.previews[0]
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-heading">
            {n > 1
              ? `Додати ${n} ${plural(n, ['картинку', 'картинки', 'картинок'])}?`
              : 'Додати картинку?'}
          </DialogTitle>
          <DialogDescription>
            {n === 1 && one ? one.meta : 'Перевірте, що вставилося саме те.'}
          </DialogDescription>
        </DialogHeader>
        {n === 1 && one ? (
          <div className="grid max-h-[60vh] place-items-center overflow-hidden rounded-2xl bg-surface p-2.5">
            {one.video ? (
              <video
                src={one.url}
                className="max-h-[56vh] rounded-lg"
                muted
                autoPlay
                loop
                playsInline
              />
            ) : (
              <img src={one.url} alt="" className="max-h-[56vh] rounded-lg object-contain" />
            )}
          </div>
        ) : (
          <div className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto">
            {shown?.previews.map((p) => (
              <div key={p.url} className="flex flex-col gap-1 rounded-2xl bg-surface p-1.5">
                {p.video ? (
                  <video src={p.url} className="aspect-4/3 w-full rounded-xl object-cover" muted />
                ) : (
                  <img src={p.url} alt="" className="aspect-4/3 w-full rounded-xl object-cover" />
                )}
                <span className="truncate px-1 text-meta text-muted-foreground" title={p.name}>
                  {p.meta}
                </span>
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="soft" onClick={onCancel}>
            Скасувати
          </Button>
          <Button variant="lime" autoFocus onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
