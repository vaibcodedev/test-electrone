import { Field } from '@/components/common/form/field'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Copy } from 'lucide-react'
import {
  PURPOSE_LABEL,
  TEMPLATE_PURPOSES,
  templateInputSchema,
  templateVersions,
  type MessageTemplate,
  type TemplatePatch,
  type TemplatePurpose,
  type TemplateVersion
} from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/common/data/kbd'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import {
  AutoTitle,
  EditorStack,
  EnumSelect,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { PurposeBadge } from '../purpose-badge'
import { SituationCombobox } from '../situation-combobox'
import { TemplateVersionsBar } from '../template-versions-bar'
import { nextVersionName, removeVersionPatch } from '../../../model/template-versions'
import { CopyTemplateButton } from '../copy-template-button'
import { TemplateResults } from '../template-results'
import { TemplateVariables } from '../template-variables'

const TPL_L = limitsOf(templateInputSchema)

const PURPOSE_OPTIONS = TEMPLATE_PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABEL[p] }))

/** «Для чого» in the record: the coloured label while reading, a Select in «Редагувати». */
function PurposeField({
  value,
  onChange
}: {
  value: TemplatePurpose
  onChange: (purpose: TemplatePurpose) => void
}): ReactElement {
  const readOnly = useReadOnly()
  return readOnly ? (
    <PurposeBadge purpose={value} />
  ) : (
    <EnumSelect options={PURPOSE_OPTIONS} value={value} onChange={onChange} ariaLabel="Для чого" />
  )
}

export function TemplateDetail({
  t,
  onClose
}: {
  t: MessageTemplate
  onClose: () => void
}): React.ReactElement {
  const update = useApiMutation('templates', 'update')
  const remove = useApiMutation('templates', 'remove', {
    successMessage: 'Шаблон переміщено в кошик',
    trashUndo: 'template'
  })
  const save = (patch: TemplatePatch): void => update.mutate({ id: t.id, patch })
  const entity = { type: 'template' as const, id: t.id }
  const isTalk = t.situation === 'small_talk'

  // Text versions: the one shown here is local (nothing global is remembered). Edits of different versions in
  // quick succession build on the latest list sent, not on a copy the server has not answered yet.
  const all = templateVersions(t)
  const [shown, setShown] = useState(0)
  const active = Math.min(shown, all.length - 1)
  const latest = useRef<TemplateVersion[]>(t.versions ?? [])
  useEffect(() => {
    latest.current = t.versions ?? []
  }, [t.versions])
  const saveVersions = (versions: TemplateVersion[]): void => {
    latest.current = versions
    save({ versions })
  }
  const setVersion = (i: number, v: Partial<TemplateVersion>): void => {
    if (i === 0) save(v.name !== undefined ? { bodyName: v.name } : { body: v.body ?? '' })
    else saveVersions(latest.current.map((x, k) => (k === i - 1 ? { ...x, ...v } : x)))
  }
  const current = all[active]
  const anyText = all.some((v) => v.body.trim())

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(t.id)}
      emptyHint={
        <>
          Тексту шаблону ще немає. Натисніть «Редагувати» або <Kbd>E</Kbd> і напишіть відповідь —
          змінні у фігурних дужках заповните під час копіювання.
        </>
      }
      headerExtra={
        anyText ? (
          <CopyTemplateButton template={t} version={active} />
        ) : (
          <DisabledHint reason="Додайте текст шаблону, щоб скопіювати">
            <Button variant="soft" size="sm" disabled>
              <Copy /> Скопіювати
            </Button>
          </DisabledHint>
        )
      }
      aside={
        <EntityAside
          entity={entity}
          tags={t.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={t.createdAt}
          updatedAt={t.updatedAt}
          files={false}
        >
          {/* No value: a main from before the field (dev not restarted) — no empty block. */}
          {t.purpose && (
            <Field label="Для чого">
              <PurposeField value={t.purpose} onChange={(purpose) => save({ purpose })} />
            </Field>
          )}
          <Field label="Ситуація" htmlFor={`situation-${t.id}`}>
            <SituationCombobox
              id={`situation-${t.id}`}
              value={t.situation}
              maxLength={TPL_L.situation}
              onChange={(situation) => save({ situation })}
            />
          </Field>
          <TemplateResults t={t} />
        </EntityAside>
      }
    >
      <EditorStack>
        <AutoTitle
          value={t.title}
          onSave={(title) => save({ title })}
          maxLength={TPL_L.title}
          placeholder="Назва шаблону"
        />
        <TextareaBlock
          label={isTalk ? 'Фраза клієнта' : 'Коли використовувати'}
          value={t.trigger}
          maxLength={TPL_L.trigger}
          onSave={(trigger) => save({ trigger })}
          placeholder={isTalk ? 'How are you doing?' : 'Напр.: клієнт запитав про терміни'}
        />
        <TemplateVersionsBar
          all={all}
          active={active}
          onActive={setShown}
          onRename={(i, name) => setVersion(i, { name })}
          onAdd={() => {
            saveVersions([...latest.current, { name: nextVersionName(all), body: '' }])
            setShown(all.length)
          }}
          onRemove={(i) => {
            const patch = removeVersionPatch(all, i)
            latest.current = patch.versions as TemplateVersion[]
            save(patch)
            setShown(Math.max(0, i - 1))
          }}
        />
        <TextareaBlock
          // One field per version: switching shows that version's own text and saves into it.
          key={`${active}/${all.length}`}
          label={isTalk ? 'Моя відповідь' : 'Текст'}
          hint={
            <span data-edit-only>
              Змінні у фігурних дужках — {'{client}'}, {'{deadline}'} — заповнюються під час
              копіювання.
            </span>
          }
          value={current.body}
          maxLength={TPL_L.body}
          onSave={(body) => setVersion(active, { body })}
          placeholder="Hi {client}, …"
          className="min-h-48 text-lead leading-relaxed"
        />
        <TemplateVariables body={current.body} />
        <TextareaBlock
          label="Нотатка для себе"
          value={t.note}
          maxLength={TPL_L.note}
          onSave={(note) => save({ note })}
          placeholder="Напр.: не для клієнтів із фіксованим бюджетом"
        />
      </EditorStack>
    </DetailPane>
  )
}
