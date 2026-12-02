import { useState, type ReactElement } from 'react'
import { FileText } from 'lucide-react'
import type { FileSource } from '@shared/domain/designs'
import { resumeInputSchema } from '@shared/domain/jobs'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

const LIMITS = limitsOf(resumeInputSchema)

const REQUIRED = requiredOf(resumeInputSchema)

/** Remounted (key) on every open, so the fields start fresh: Radix calls onOpenChange only on close. */
export function NewVersionDialog({
  open,
  onOpenChange,
  source,
  suggestedTitle
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: FileSource | null
  suggestedTitle: string
}): ReactElement {
  const create = useApiMutation('jobs', 'createResume', {
    successMessage: 'Версію резюме додано',
    onSuccess: () => onOpenChange(false)
  })
  const [title, setTitle] = useState(suggestedTitle)
  const [changes, setChanges] = useState('')
  const [isCurrent, setIsCurrent] = useState(true)
  const fileName =
    source?.kind === 'path'
      ? source.path.split(/[\\/]/).pop()
      : source?.kind === 'bytes'
        ? source.name
        : ''

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Нова версія резюме"
      submitLabel="Додати версію"
      pending={create.isPending}
      onSubmit={() =>
        create.mutate({
          input: { title: title.trim(), changes, isCurrent },
          source: source ?? undefined
        })
      }
    >
      {fileName && (
        <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-body">
          <FileText className="size-4 text-muted-foreground" /> {fileName}
        </div>
      )}
      <Field label="Назва версії" htmlFor="resume-title" required={REQUIRED.title}>
        <Input
          id="resume-title"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="v3 Frontend, акцент на Next.js"
          maxLength={LIMITS.title}
        />
      </Field>
      <Field
        label="Що змінилося"
        htmlFor="resume-changes"
        count={{ length: changes.length, max: LIMITS.changes }}
      >
        <Textarea
          id="resume-changes"
          value={changes}
          onChange={(e) => setChanges(e.target.value)}
          placeholder="Додано проєкт на Hydrogen, прибрано старий досвід…"
          maxLength={LIMITS.changes}
        />
      </Field>
      <div className="flex items-center gap-2">
        <Switch id="resume-current" checked={isCurrent} onCheckedChange={setIsCurrent} />
        <Label htmlFor="resume-current" className="text-body text-foreground">
          Зробити поточною — її надсилатиму
        </Label>
      </div>
    </FormDialog>
  )
}
