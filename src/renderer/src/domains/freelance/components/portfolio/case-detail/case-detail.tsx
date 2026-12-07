import { Field } from '@/components/common/form/field'
import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ClipboardCopy } from 'lucide-react'
import { caseInputSchema, type CasePatch, type PortfolioCase } from '@shared/domain/freelance'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Kbd } from '@/components/common/data/kbd'
import { LinkInput } from '@/components/common/form/link-input'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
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

/**
 * «Проєкт»: while reading, the linked project is a link to it and no link hides the field; while editing,
 * a Select whose «Не пов’язано» is a placeholder (an item would read as a value).
 */
function CaseProject({
  projectId,
  onChange
}: {
  projectId: string | null
  onChange: (projectId: string | null) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const navigate = useNavigate()
  const { data: projectList = [] } = useApi('projects', 'list')
  const project = projectList.find((p) => p.id === projectId)
  return (
    <Field label="Проєкт">
      {readOnly ? (
        project ? (
          <span data-view>
            <Button
              variant="link"
              className="no-underline hover:underline"
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              {project.title}
            </Button>
          </span>
        ) : (
          <span data-empty />
        )
      ) : (
        <Select
          value={projectId ?? ''}
          onValueChange={(v) => onChange(v === NO_PROJECT ? null : v)}
        >
          <SelectTrigger className="w-full" aria-label="Проєкт">
            <SelectValue placeholder="Не пов’язано" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PROJECT}>Не пов’язано</SelectItem>
            {projectList.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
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
      emptyHint={
        <>
          Опишіть завдання клієнта, що зроблено й результат — з них збереться текст англійською.
          Натисніть «Редагувати» або <Kbd>E</Kbd>.
        </>
      }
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
        >
          <Field label="Тип завдання" htmlFor={`niche-${c.id}`}>
            <NicheCombobox
              id={`niche-${c.id}`}
              value={c.niche}
              maxLength={CASE_L.niche}
              onChange={(niche) => save({ niche })}
            />
          </Field>
          {/* Textareas, not inputs: a long value wraps while reading instead of ending in «…». */}
          <TextareaBlock
            label="Клієнт / індустрія"
            value={c.client}
            maxLength={CASE_L.client}
            onSave={(client) => save({ client })}
            placeholder="E-commerce, SaaS…"
          />
          <TextareaBlock
            label="Стек"
            value={c.stack}
            maxLength={CASE_L.stack}
            onSave={(stack) => save({ stack })}
            placeholder="Next.js, Tailwind, Stripe"
          />
          <LinkInput
            label="Посилання"
            value={c.url}
            maxLength={CASE_L.url}
            onSave={(url) => save({ url })}
            openLabel="Відкрити кейс"
          />
          <CaseProject projectId={c.projectId} onChange={(projectId) => save({ projectId })} />
        </EntityAside>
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
        <TextareaBlock
          label="Текст англійською"
          hint="Його копіює кнопка «Скопіювати англійською». Якщо поле порожнє, текст збереться із завдання, що зроблено й результату."
          value={c.textEn}
          maxLength={CASE_L.textEn}
          onSave={(textEn) => save({ textEn })}
          className="min-h-40 text-lead leading-relaxed"
          placeholder="Built a … that …"
        />
        {!c.coverPath && <CaseCover c={c} />}
      </EditorStack>
    </DetailPane>
  )
}
