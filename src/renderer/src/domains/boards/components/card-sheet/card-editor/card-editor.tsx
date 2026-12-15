import { type ReactElement, useMemo, type RefObject } from 'react'
import { Link } from 'react-router'
import { SquareKanban } from 'lucide-react'
import {
  PRIORITIES,
  type BoardColumn,
  type CardDetails,
  type CardPatch,
  type Priority
} from '@shared/domain/boards'
import { ENTITY_META } from '@shared/entity-types'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { fmtDateTime } from '@/lib/format/format'
import { SheetDescription, SheetTitle } from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { InlineTitle } from '@/components/common/record/inline-title'
import { RecordActions } from '@/components/common/record/record-actions'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Kbd } from '@/components/common/data/kbd'
import { RecordMode } from '@/components/common/record/record-mode'
import type { DetailMode } from '@/components/common/record/detail-mode-model'
import { DatePicker } from '@/components/common/form/date-picker'
import { MarkdownField } from '@/components/common/editor/markdown'
import { TagsSection } from '@/components/common/record/tags'
import { LinksPanel } from '@/components/common/record/links-panel'
import { MentionsPanel } from '@/components/common/record/mentions-panel'
import { CurrentRecordContext } from '@/hooks/record/use-current-record'
import { usePublishMode } from '@/components/common/record/detail-pane'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { AttachmentsPanel } from '@/components/common/record/attachments'
import { TimerButton } from '@/components/common/record/timer'
import { TimeSection } from '@/components/common/record/time-section'
import { cn } from '@/lib/utils'
import { PRIORITY_LABEL } from '../../../model/labels'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { CARD_LIMITS } from '../../../model/constants'
import { useRepeatToast } from '../../../hooks/use-repeat-toast'
import { useChecklistActions } from '../../../hooks/use-checklist-actions'
import { DueChip } from '../../due-chip'
import { Checklist } from '../checklist'
import { RepeatField } from '../repeat-field'

/** The card itself in the sheet: header actions, fields, description, checklist, tags, links and files. */
export function CardEditor({
  card,
  columns,
  boardLink,
  onClose,
  modeRef
}: {
  card: CardDetails
  columns: BoardColumn[]
  boardLink: boolean
  onClose: () => void
  modeRef?: RefObject<DetailMode | null>
}): ReactElement {
  const notifyRepeat = useRepeatToast()
  // A change of column into «Готово» may create the next card of a repeating series: said in a toast.
  const update = useApiMutation('cards', 'update', {
    onSuccess: (res) => notifyRepeat(res?.repeatOutcome)
  })
  // Closes after the request: not if another card was opened meanwhile.
  const stillOpen = useStillCurrent(card.id)
  const remove = useApiMutation('cards', 'remove', {
    successMessage: 'Картку переміщено в кошик',
    trashUndo: 'card',
    onSuccess: () => {
      if (stillOpen()) onClose()
    }
  })
  const patch = (p: CardPatch): void => update.mutate({ id: card.id, patch: p })
  const [title, setTitle] = useAutosave(card.title, (t) => t.trim() && patch({ title: t.trim() }))
  const [description, setDescription] = useAutosave(card.description, (d) =>
    patch({ description: d })
  )

  const mode = useRecordMode(card.id, 'card')
  const checklist = useChecklistActions(card.id)
  // The «[[» menu of the description leaves the card itself out.
  const self = useMemo(() => ({ type: 'card' as const, id: card.id }), [card.id])
  usePublishMode(modeRef, mode)
  const sparse = !card.description.trim() && card.checklist.length === 0 && !card.dueAt
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Same header order as every record (DetailPane): Esc in the sheet goes through guardSheet, not data-close-detail. */}
      <RecordActions
        entity={{ type: 'card', id: card.id }}
        mode={mode}
        extra={
          <>
            <TimerButton target={self} />
            {/* Capped and cut with «…» (the whole name on hover): a long board name stays beside «Таймер». The cap is
                on the inner span — the slot gives its direct children max-w-full. */}
            <div className="flex min-w-0">
              <span
                className="max-w-60 truncate text-caption text-muted-foreground"
                title={card.boardTitle}
              >
                {card.boardTitle}
              </span>
            </div>
          </>
        }
        onDelete={() => remove.mutate(card.id)}
        onClose={onClose}
        className="border-b border-border px-5 py-3"
      />
      <RecordMode mode={mode}>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <SheetTitle className="sr-only">{card.title}</SheetTitle>
          <SheetDescription className="sr-only">Картка дошки</SheetDescription>
          <InlineTitle
            value={title}
            onChange={setTitle}
            placeholder="Назва картки"
            maxLength={CARD_LIMITS.title}
            className="text-headline"
          />
          {boardLink && (
            <Button variant="subtle" size="sm" asChild className="mt-3">
              <Link to={ENTITY_META.board.route(card.boardId)}>
                <SquareKanban /> Відкрити дошку
              </Link>
            </Button>
          )}

          <FieldRow className="mt-5">
            <Field label="Колонка">
              <Select value={card.columnId} onValueChange={(columnId) => patch({ columnId })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Пріоритет">
              {/* «Без пріоритету» is a placeholder, not a value: view mode hides the field (globals.css). */}
              <Select
                value={card.priority === 'none' ? '' : card.priority}
                onValueChange={(v) => patch({ priority: v as Priority })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={PRIORITY_LABEL.none} />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className={cn('size-2 rounded-full', PRIORITY_DOT[p])} />
                      {PRIORITY_LABEL[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {mode.editing ? (
              <Field label="Дедлайн" className="col-span-2">
                <DatePicker
                  withTime
                  value={card.dueAt}
                  onChange={(dueAt) => patch({ dueAt })}
                  placeholder="Без дедлайну"
                />
              </Field>
            ) : (
              card.dueAt && (
                // Same chip as on the kanban: an overdue deadline is red here too.
                <Field label="Дедлайн" className="col-span-2">
                  {/* Field stretches its direct children: the wrapper takes the width, the chip stays as wide as its text. */}
                  <div>
                    <DueChip
                      dueAt={card.dueAt}
                      done={columns.find((c) => c.id === card.columnId)?.isDone ?? false}
                    />
                  </div>
                </Field>
              )
            )}
            <RepeatField
              value={card.repeat ?? null}
              dueAt={card.dueAt}
              onChange={(repeat) => patch({ repeat })}
            />
          </FieldRow>
          {!mode.editing && sparse && (
            <p className="mt-5 text-body text-muted-foreground">
              Опису, дедлайну й чек-листа поки немає. Натисніть «Редагувати» або <Kbd>E</Kbd>, щоб
              додати.
            </p>
          )}

          <section className="mt-5">
            <CurrentRecordContext.Provider value={self}>
              <MarkdownField
                label="Опис"
                value={description}
                onChange={setDescription}
                placeholder="Опис, посилання, деталі…"
                maxLength={CARD_LIMITS.description}
                minHeight="160px"
              />
            </CurrentRecordContext.Provider>
          </section>

          <div className="mt-6">
            <Checklist card={card} actions={checklist} />
          </div>

          <div className="mt-6 flex flex-col gap-6">
            {/* Same order as every record column: fields → мітки → зв’язки → файли. */}
            <TagsSection
              value={card.tags}
              onChange={(tagIds) => patch({ tagIds })}
              entity={{ type: 'card', id: card.id }}
            />
            <LinksPanel entity={{ type: 'card', id: card.id }} />
            <MentionsPanel entity={{ type: 'card', id: card.id }} />
            <AttachmentsPanel entity={{ type: 'card', id: card.id }} />
            {/* The timer starts from «Таймер» in the header; here — what it recorded, and time added by hand. */}
            <TimeSection
              target={self}
              showBillable={false}
              withStart={false}
              heading="label"
              emptyText="Часу на картці ще немає. Натисніть «Таймер» угорі або додайте вручну."
            />
            <div className="text-meta text-muted-foreground">
              Створено {fmtDateTime(card.createdAt)}
              {card.completedAt && ` · виконано ${fmtDateTime(card.completedAt)}`}
            </div>
          </div>
        </div>
      </RecordMode>
    </div>
  )
}
