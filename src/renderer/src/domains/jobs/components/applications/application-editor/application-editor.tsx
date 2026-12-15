import { type ReactElement, type RefObject } from 'react'
import { type ApplicationDetails, type ApplicationPatch } from '@shared/domain/jobs'
import { useApi, useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { fmtDayFull } from '@/lib/format/format'
import { SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { EntityAside } from '@/components/common/record/entity-aside'
import { InlineTitle } from '@/components/common/record/inline-title'
import { type DetailMode } from '@/components/common/record/detail-mode-model'
import { RecordMode } from '@/components/common/record/record-mode'
import { LinkInput } from '@/components/common/form/link-input'
import { DatePicker } from '@/components/common/form/date-picker'
import { MarkdownField } from '@/components/common/editor/markdown'
import { usePublishMode } from '@/components/common/record/detail-pane'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { Choice } from '@/components/common/form/choice'
import { CompanyCombobox } from '../../company-combobox'
import { StageSection } from '../stage-section'
import { AskedQuestions } from '../../questions/asked-questions'
import { ApplicationEditorHeader } from '../application-editor-header'
import { APPLICATION_L } from '../../../model/limits'
import { ConditionsSection } from '../conditions-section'
import { SentSection } from '../sent-section'

export function ApplicationEditor({
  application: a,
  onClose,
  modeRef
}: {
  application: ApplicationDetails
  onClose: () => void
  modeRef?: RefObject<DetailMode | null>
}): ReactElement {
  const update = useApiMutation('jobs', 'update')
  const { data: boards = [] } = useApi('jobs', 'boards', { includeInactive: true })
  const patch = (p: ApplicationPatch): void => update.mutate({ id: a.id, patch: p })
  const [title, setTitle] = useAutosave(a.title, (t) => t.trim() && patch({ title: t.trim() }))
  const [description, setDescription] = useAutosave(a.description, (v) => patch({ description: v }))
  const [notes, setNotes] = useAutosave(a.notes, (v) => patch({ notes: v }))

  const mode = useRecordMode(a.id, 'application')
  usePublishMode(modeRef, mode)
  const board = boards.find((b) => b.id === a.boardId)
  // While reading, a section with nothing in it is not drawn, its separator included; «Етапи» stays, its
  // hint is how one learns to add a stage.
  const hasTexts = mode.editing || !!a.description.trim() || !!a.notes.trim()
  const hasSent = mode.editing || !!a.resumeId || !!a.coverLetter.trim() || !!a.contact.trim()
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ApplicationEditorHeader application={a} mode={mode} patch={patch} onClose={onClose} />

      <RecordMode mode={mode}>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <SheetTitle className="sr-only">{a.title}</SheetTitle>
          <SheetDescription className="sr-only">Вакансія</SheetDescription>
          <InlineTitle
            value={title}
            onChange={setTitle}
            placeholder="Посада"
            className="text-headline"
            maxLength={APPLICATION_L.title}
          />

          <FieldRow className="mt-5">
            <Field label="Компанія" className="col-span-2">
              <CompanyCombobox
                value={{ companyId: a.companyId, companyName: a.companyName }}
                onChange={({ companyId, companyName }) => patch({ companyId, companyName })}
              />
            </Field>
            <Field label="Сайт">
              {/* Editor sits outside RecordMode, so it reads the mode itself; «Не вказано» isn't shown as a value. */}
              {mode.editing ? (
                <Choice
                  value={a.boardId}
                  onChange={(boardId) => patch({ boardId })}
                  none="Не вказано"
                  options={boards.map((b) => ({ value: b.id, label: b.name }))}
                />
              ) : board ? (
                <span className="text-body">{board.name}</span>
              ) : (
                <span data-empty />
              )}
            </Field>
            <Field label="Посилання на вакансію">
              <LinkInput value={a.url} onSave={(url) => patch({ url })} />
            </Field>
            <Field label="Надіслано">
              <DatePicker
                value={a.appliedAt}
                onChange={(appliedAt) => patch({ appliedAt })}
                placeholder="Ще не надіслано"
              />
            </Field>
            <Field label="Нагадати про себе">
              <DatePicker
                value={a.followUpAt}
                onChange={(followUpAt) => patch({ followUpAt })}
                placeholder="Не нагадувати"
              />
            </Field>
            {/* Set by status changes, not typed in: shown next to «Надіслано», where the reply date is looked for. */}
            {a.repliedAt && (
              <Field label="Відповіли">
                <span className="text-body">{fmtDayFull(a.repliedAt)}</span>
              </Field>
            )}
            {a.closedAt && (
              <Field label="Закрито">
                <span className="text-body">{fmtDayFull(a.closedAt)}</span>
              </Field>
            )}
          </FieldRow>

          <Separator className="my-6" />

          <ConditionsSection application={a} patch={patch} />

          <Separator className="my-6" />

          <StageSection applicationId={a.id} stages={a.stages} />

          {hasSent && (
            <>
              <Separator className="my-6" />
              <SentSection application={a} patch={patch} />
            </>
          )}

          {/* Brings its own separator; while reading an empty list it renders nothing. */}
          <AskedQuestions questions={a.questions} applicationId={a.id} companyId={a.companyId} />

          {hasTexts && (
            <>
              <Separator className="my-6" />
              <section className="flex flex-col gap-4">
                <MarkdownField
                  label="Текст вакансії"
                  value={description}
                  onChange={setDescription}
                  placeholder="Вставте текст вакансії"
                  minHeight="120px"
                  maxLength={APPLICATION_L.description}
                />
                <MarkdownField
                  label="Нотатки"
                  value={notes}
                  onChange={setNotes}
                  placeholder="Враження, домовленості, питання до оферу"
                  minHeight="100px"
                  maxLength={APPLICATION_L.notes}
                />
              </section>
            </>
          )}

          {/* The standard column; tags hide while empty in view mode. */}
          <div className="mt-6 flex flex-col gap-2">
            <EntityAside
              entity={{ type: 'application', id: a.id }}
              tags={a.tags}
              onTagsChange={(tagIds) => patch({ tagIds })}
              createdAt={a.createdAt}
              updatedAt={a.updatedAt}
            />
          </div>
        </div>
      </RecordMode>
    </div>
  )
}
