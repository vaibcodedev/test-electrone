import { useMemo, useState, type ReactElement } from 'react'
import { fieldMax } from '@shared/domain/limits'
import {
  PRIORITIES,
  TEMPLATE_CHECKS_MAX,
  cardCheckInputSchema,
  type CardTemplate,
  type Priority
} from '@shared/domain/boards'
import type { Tag } from '@shared/domain/common'
import { useApi, useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { TagPicker } from '@/components/common/record/tags/tag-picker'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { fmtNumber } from '@/lib/format/format'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { cn } from '@/lib/utils'
import { PRIORITY_LABEL } from '../../../model/labels'
import { TEMPLATE_LIMITS, TEMPLATE_REQUIRED } from '../../../model/constants'

const NO_TAGS: Tag[] = []
/** One sub-task line, as on a card. */
const ENTRY_MAX = fieldMax(cardCheckInputSchema.shape.text)

/** Sub-tasks typed one per line: blank lines are dropped. */
const linesOf = (text: string): string[] =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

/** The sub-tasks box takes all the lines a template may hold, each at its full length. */
const CHECKS_TEXT_MAX = TEMPLATE_CHECKS_MAX * (ENTRY_MAX + 1)

function checksError(lines: string[]): string | undefined {
  if (lines.length > TEMPLATE_CHECKS_MAX)
    return `Не більше ${fmtNumber(TEMPLATE_CHECKS_MAX)} підзавдань — зараз ${fmtNumber(lines.length)}`
  const long = lines.findIndex((l) => l.length > ENTRY_MAX)
  if (long >= 0)
    return `Рядок ${long + 1} довший за ${fmtNumber(ENTRY_MAX)} символів — скоротіть його`
  return undefined
}

/** A card template: create (no `template`) or edit. Opens clean every time (freshOnOpen). */
function CardTemplateForm({
  boardId,
  template,
  open,
  onOpenChange
}: {
  boardId: string
  /** null — a new template. */
  template: CardTemplate | null
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const [title, setTitle] = useState(template?.title ?? '')
  const [description, setDescription] = useState(template?.description ?? '')
  const [priority, setPriority] = useState<Priority>(template?.priority ?? 'none')
  const [checks, setChecks] = useState((template?.checklist ?? []).join('\n'))
  const [tagIds, setTagIds] = useState<string[]>(template?.tagIds ?? [])
  const { data: allTags = NO_TAGS } = useApi('tags', 'list')
  // Tags deleted since the template was saved simply don't show (a card from it won't get them either).
  const tags = useMemo(() => allTags.filter((t) => tagIds.includes(t.id)), [allTags, tagIds])
  const lines = linesOf(checks)
  const save = useApiMutation('boards', 'saveTemplate', {
    successMessage: template ? 'Шаблон збережено' : 'Шаблон створено',
    onSuccess: () => onOpenChange(false)
  })
  const input = {
    title: title.trim(),
    description,
    priority,
    checklist: lines,
    // As stored, not as shown: the tag list loading after the dialog opened is no change.
    tagIds
  }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={template ? 'Шаблон картки' : 'Новий шаблон картки'}
      description="Нова картка з шаблону отримає ці назву, опис, пріоритет, підзавдання й мітки."
      submitLabel={template ? 'Зберегти' : 'Створити шаблон'}
      pending={save.isPending}
      values={template ? input : undefined}
      onSubmit={() => save.mutate({ boardId, id: template?.id, input })}
      className="sm:max-w-lg"
    >
      <Field label="Назва" htmlFor="template-title" required={TEMPLATE_REQUIRED.title}>
        <Input
          id="template-title"
          autoFocus
          value={title}
          maxLength={TEMPLATE_LIMITS.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Напр.: Баг"
        />
      </Field>
      <Field label="Опис (необов’язково)" htmlFor="template-description">
        <Textarea
          id="template-description"
          value={description}
          maxLength={TEMPLATE_LIMITS.description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Кроки, посилання, що перевірити…"
        />
      </Field>
      <Field label="Пріоритет" htmlFor="template-priority">
        <Select value={priority} onValueChange={(p) => setPriority(p as Priority)}>
          <SelectTrigger id="template-priority" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  <span className={cn('size-2 rounded-full', PRIORITY_DOT[p])} />
                  {PRIORITY_LABEL[p]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field
        label="Підзавдання"
        htmlFor="template-checks"
        hint="Кожен рядок — окремий пункт чек-ліста."
        error={checksError(lines)}
      >
        <Textarea
          id="template-checks"
          rows={4}
          value={checks}
          maxLength={CHECKS_TEXT_MAX}
          onChange={(e) => setChecks(e.target.value)}
          placeholder={'Відтворити\nВиправити\nПеревірити'}
        />
      </Field>
      <Field label="Мітки">
        <TagPicker value={tags} onChange={setTagIds} />
      </Field>
    </FormDialog>
  )
}

export const CardTemplateDialog = freshOnOpen(CardTemplateForm, {
  identity: (p) => p.template?.id ?? 'new'
})
