import { ClipboardCopy } from 'lucide-react'
import { caseInputSchema, type CasePatch, type PortfolioCase } from '@shared/domain/freelance'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { Button } from '@/components/ui/button'
import { LinkInput } from '@/components/common/form/link-input'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropChip } from '@/components/common/record/prop-chip'
import { PropertyRow } from '@/components/common/record/property-row'
import { copyText } from '@/components/common/actions/copy-text'
import {
  AutoMarkdown,
  AutoTitle,
  EditorStack,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { NicheCombobox } from '../../niche-combobox'
import { CaseCover } from '../case-cover'

const CASE_L = limitsOf(caseInputSchema)

/** English block ready to paste into a platform portfolio or a proposal. */
function englishText(c: PortfolioCase): string {
  const body =
    c.textEn.trim() ||
    [
      c.problem && `Challenge: ${c.problem}`,
      c.whatDone && `What I did: ${c.whatDone}`,
      c.result && `Result: ${c.result}`
    ]
      .filter(Boolean)
      .join('\n\n')
  return [c.title, body, c.stack && `Stack: ${c.stack}`, c.url && `Link: ${c.url}`]
    .filter(Boolean)
    .join('\n\n')
}

const NO_PROJECT = '__none__'

/** «Проєкт» as a chip: a menu of the projects, «Не пов’язано» reads as «+ Проєкт» (no value, not an item). */
function CaseProject({
  projectId,
  onChange
}: {
  projectId: string | null
  onChange: (projectId: string | null) => void
}): React.ReactElement {
  const { data: projectList = [] } = useApi('projects', 'list')
  return (
    <ChoiceChip
      label="Проєкт"
      value={projectId ?? NO_PROJECT}
      empty={NO_PROJECT}
      onChange={(v) => onChange(v === NO_PROJECT ? null : v)}
      options={[
        { value: NO_PROJECT, label: 'Не пов’язано' },
        ...projectList.map((p) => ({ value: p.id, label: p.title }))
      ]}
    />
  )
}

export function CaseDetail({
  c,
  onClose
}: {
  c: PortfolioCase
  onClose: () => void
}): React.ReactElement {
  const update = useApiMutation('cases', 'update')
  const remove = useApiMutation('cases', 'remove', {
    successMessage: 'Кейс переміщено в кошик',
    trashUndo: 'case'
  })
  const save = (patch: CasePatch): void => update.mutate({ id: c.id, patch })
  const entity = { type: 'case' as const, id: c.id }
  // Without any text the copy would be just the title: the button waits for content.
  const nothingToCopy = ![c.textEn, c.problem, c.whatDone, c.result].some((t) => t.trim())
  const copyButton = (
    <Button
      variant="lime"
      size="sm"
      disabled={nothingToCopy}
      onClick={() => void copyText(englishText(c), 'Текст кейсу скопійовано')}
    >
      <ClipboardCopy /> Скопіювати англійською
    </Button>
  )

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(c.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      headerExtra={
        <DisabledHint
          reason={
            nothingToCopy
              ? 'Заповніть завдання, що зроблено або результат, щоб скопіювати'
              : undefined
          }
        >
          {copyButton}
        </DisabledHint>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={c.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={c.createdAt}
          updatedAt={c.updatedAt}
        />
      }
    >
      <EditorStack>
        {/* Without a cover the drop zone goes last: E must not push the title down by its height. */}
        {c.coverPath && <CaseCover c={c} />}
        <AutoTitle
          value={c.title}
          onSave={(title) => save({ title })}
          maxLength={CASE_L.title}
          placeholder="Назва кейсу"
        />
        {/* Layout B: the facts as chips under the title, the three texts at full width, the empty extras folded. */}
        <PropertyRow>
          <NicheCombobox
            chip="Тип завдання"
            value={c.niche}
            maxLength={CASE_L.niche}
            onChange={(niche) => save({ niche })}
          />
          <PropChip
            label="Клієнт / індустрія"
            value={c.client}
            onSave={(client) => save({ client })}
            maxLength={CASE_L.client}
            placeholder="E-commerce, SaaS…"
          />
          <PropChip
            label="Стек"
            value={c.stack}
            onSave={(stack) => save({ stack })}
            maxLength={CASE_L.stack}
            placeholder="Next.js, Tailwind, Stripe"
          />
          <CaseProject projectId={c.projectId} onChange={(projectId) => save({ projectId })} />
        </PropertyRow>
        <AutoMarkdown
          label="Завдання клієнта"
          value={c.problem}
          onSave={(problem) => save({ problem })}
          maxLength={CASE_L.problem}
          minHeight="100px"
          placeholder="Що хотів клієнт і яка була проблема"
        />
        <AutoMarkdown
          label="Що зроблено"
          value={c.whatDone}
          onSave={(whatDone) => save({ whatDone })}
          maxLength={CASE_L.whatDone}
          minHeight="140px"
          placeholder="Ключові рішення: що й як зроблено"
        />
        <AutoMarkdown
          label="Результат"
          value={c.result}
          onSave={(result) => save({ result })}
          maxLength={CASE_L.result}
          minHeight="100px"
          placeholder="Цифри: швидкість, конверсія, терміни"
        />
        <OptionalFields
          fields={[
            {
              id: 'url',
              label: 'Посилання',
              filled: !!c.url,
              content: (
                <LinkInput
                  label="Посилання"
                  value={c.url}
                  maxLength={CASE_L.url}
                  onSave={(url) => save({ url })}
                  openLabel="Відкрити кейс"
                />
              )
            },
            {
              id: 'textEn',
              label: 'Текст англійською',
              filled: !!c.textEn,
              content: (
                <TextareaBlock
                  label="Текст англійською"
                  hint="Його копіює кнопка «Скопіювати англійською». Якщо поле порожнє, текст збереться із завдання, що зроблено й результату."
                  value={c.textEn}
                  maxLength={CASE_L.textEn}
                  onSave={(textEn) => save({ textEn })}
                  className="min-h-40 text-lead leading-relaxed"
                  placeholder="Built a … that …"
                />
              )
            }
          ]}
        />
        {!c.coverPath && <CaseCover c={c} />}
      </EditorStack>
    </DetailPane>
  )
}
