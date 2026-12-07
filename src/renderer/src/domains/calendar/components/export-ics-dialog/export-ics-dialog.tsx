import { type ReactElement, useId, useState } from 'react'
import { toast } from 'sonner'
import { ICS_SOURCES, type IcsSource } from '@shared/domain/calendar'
import { useApiMutation } from '@/api/query'
import { plural } from '@/lib/format/format'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet
} from '@/components/ui/field'
import { SubmitButton } from '@/components/common/form/submit-button'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { ICS_SOURCE_TEXT } from '../../model/constants'

function ExportIcsDialogForm({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const [picked, setPicked] = useState<IcsSource[]>([...ICS_SOURCES])
  const exportIcs = useApiMutation('events', 'exportIcs', {
    onSuccess: (res) => {
      // null — the save dialog was cancelled: the export dialog stays for another try.
      if (!res) return
      toast.success(
        `Календар збережено: ${res.count} ${plural(res.count, ['подія', 'події', 'подій'])}`,
        { description: res.path }
      )
      onOpenChange(false)
    }
  })
  const id = useId()
  const toggle = (s: IcsSource, on: boolean): void =>
    setPicked((p) =>
      on ? ICS_SOURCES.filter((x) => x === s || p.includes(x)) : p.filter((x) => x !== s)
    )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Never taller than the window: the list scrolls, «Зберегти файл» stays in view (960×640). */}
      <DialogContent className="flex flex-col overflow-hidden rounded-3xl p-6 sm:max-w-120">
        <DialogHeader>
          <DialogTitle className="font-display text-heading">Експорт календаря</DialogTitle>
          <DialogDescription>
            Файл .ics відкриває будь-який календар: Google, Apple, Outlook. Це знімок на цю мить —
            нові зміни у Vault самі туди не потраплять, для оновлення експортуйте ще раз.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!picked.length || exportIcs.isPending) return
            exportIcs.mutate({ sources: picked })
          }}
        >
          <DialogBody className="flex flex-col gap-5">
            <FieldSet>
              <FieldLegend variant="label" className="mb-1">
                Що додати
              </FieldLegend>
              <FieldGroup data-slot="checkbox-group" className="gap-3">
                {ICS_SOURCES.map((s) => (
                  <Field key={s} orientation="horizontal">
                    <Checkbox
                      id={`${id}-${s}`}
                      checked={picked.includes(s)}
                      onCheckedChange={(on) => toggle(s, on === true)}
                    />
                    <FieldContent>
                      <FieldLabel htmlFor={`${id}-${s}`} className="font-normal">
                        {ICS_SOURCE_TEXT[s].label}
                      </FieldLabel>
                      <FieldDescription>{ICS_SOURCE_TEXT[s].hint}</FieldDescription>
                    </FieldContent>
                  </Field>
                ))}
              </FieldGroup>
            </FieldSet>
            <p className="text-caption text-muted-foreground">
              Дати з інших розділів — від місяця тому до року вперед, без уже виконаних.
            </p>
          </DialogBody>
          <DialogFooter className="gap-2">
            <Button type="button" variant="soft" onClick={() => onOpenChange(false)}>
              Скасувати
            </Button>
            <SubmitButton
              variant="lime"
              reason={picked.length ? undefined : 'Виберіть, що додати у файл'}
              pending={exportIcs.isPending}
            >
              Зберегти файл
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** «Експорт у .ics» on the Calendar page: what goes into the .ics file, then main's save dialog. Opens with everything on. */
export const ExportIcsDialog = freshOnOpen(ExportIcsDialogForm)
