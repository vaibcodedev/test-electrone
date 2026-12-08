import { Fragment, useId, type ReactElement, type ReactNode } from 'react'
import type { AiAction } from '@shared/domain/ai-actions'
import type { AiActionPreview } from '@shared/domain/ai-chat'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { CodeBlock } from '@/components/common/editor/code-block'
import { Markdown } from '@/components/common/editor/markdown'
import { templateVariables, variableLabel } from '@shared/domain/freelance'

/* ───────────── The full preview's body: the record as it will look (RecordPreview puts the title above) ───────────── */

/** {variables} of a template stand out in its text, as when the template is filled in. */
function TemplateText({ text }: { text: string }): ReactElement {
  const parts = text.split(/(\{[\p{L}\w-]+\})/gu)
  return (
    <p className="text-lead leading-relaxed whitespace-pre-wrap wrap-anywhere">
      {parts.map((p, i) =>
        /^\{[\p{L}\w-]+\}$/u.test(p) ? (
          <mark key={i} className="rounded-md bg-foreground/10 px-1 font-medium text-foreground">
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </p>
  )
}

/** A labelled block of the record, as the module shows it while reading. */
function Part({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="text-caption font-semibold text-muted-foreground">{label}</h3>
      {children}
    </section>
  )
}

function Md({ label, text }: { label: string; text: string }): ReactElement | null {
  if (!text.trim()) return null
  return (
    <Part label={label}>
      <Markdown source={text} untrusted />
    </Part>
  )
}

function Plain({ label, text }: { label: string; text: string }): ReactElement | null {
  if (!text.trim()) return null
  return (
    <Part label={label}>
      <p className="text-lead leading-relaxed whitespace-pre-wrap wrap-anywhere">{text}</p>
    </Part>
  )
}

/** Checklist rows as on the «Чек-листи» page: a box per step (not tickable here), the hint under it. */
function CheckRows({
  items
}: {
  items: (string | { text: string; hint?: string })[]
}): ReactElement {
  const base = useId()
  return (
    <ul className="flex flex-col gap-1">
      {items.map((raw, i) => {
        const it = typeof raw === 'string' ? { text: raw, hint: '' } : raw
        const id = `${base}-${i}`
        return (
          <li key={id} className="flex items-start gap-3 rounded-xl px-1 py-1.5">
            <Checkbox
              id={id}
              disabled
              className="mt-0.5"
              aria-describedby={it.hint ? `${id}-hint` : undefined}
            />
            <label htmlFor={id} className="min-w-0">
              <span className="text-lead leading-snug wrap-anywhere">{it.text}</span>
              {it.hint && (
                <span id={`${id}-hint`} className="mt-0.5 block text-caption text-muted-foreground">
                  {it.hint}
                </span>
              )}
            </label>
          </li>
        )
      })}
    </ul>
  )
}

/** The content under the title, per record type. */
export function ActionBody({
  action,
  preview
}: {
  action: AiAction
  preview: AiActionPreview
}): ReactElement | null {
  switch (action.type) {
    case 'create_checklist':
      return (
        <>
          {action.description && (
            <p className="text-body text-muted-foreground whitespace-pre-wrap">
              {action.description}
            </p>
          )}
          {action.sections.map((s, i) => (
            <section key={i} className="flex flex-col gap-1">
              <h3 className="px-1 font-display text-heading">{s.title || 'Без розділу'}</h3>
              <CheckRows items={s.items} />
            </section>
          ))}
        </>
      )
    case 'create_idea':
      return <Md label="Текст" text={action.body} />
    case 'create_note':
      return <Md label="Текст" text={action.body} />
    case 'append_text':
      return (
        <Part label={`Буде додано в кінець запису «${preview.title}»`}>
          <Markdown source={action.text} untrusted />
        </Part>
      )
    case 'add_tags':
      return (
        <Part label={`Мітки для «${preview.title}»`}>
          <div className="flex flex-wrap gap-1.5">
            {action.tags.map((t) => (
              <Badge key={t} variant="soft">
                {t}
              </Badge>
            ))}
          </div>
        </Part>
      )
    case 'create_snippet':
    case 'create_component':
      return (
        <>
          <Plain label="Опис" text={action.description} />
          <Part label="Код">
            <CodeBlock code={action.code || ' '} language={action.language} />
          </Part>
        </>
      )
    case 'create_card':
      return (
        <>
          <Md label="Опис" text={action.description} />
          {action.checks.length > 0 && (
            <Part label="Підзадачі">
              <CheckRows items={action.checks} />
            </Part>
          )}
        </>
      )
    case 'create_event':
      return <Plain label="Опис" text={action.description} />
    case 'create_board':
      return (
        <>
          <Plain label="Опис" text={action.description} />
          <Part label="Колонки">
            <div className="flex flex-wrap gap-1.5">
              {(action.columns.length
                ? action.columns
                : ['Беклог', 'У роботі', 'Рев’ю', 'Готово']
              ).map((c, i) => (
                <Badge key={i} variant="soft">
                  {c}
                </Badge>
              ))}
            </div>
          </Part>
        </>
      )
    case 'create_word':
      return (
        <>
          {action.transcription && (
            <p className="text-body text-muted-foreground">[{action.transcription}]</p>
          )}
          <Plain label="Переклад" text={action.translation} />
          {action.example && (
            <Part label="Приклад">
              <p className="text-lead italic">{action.example}</p>
              {action.exampleTranslation && (
                <p className="text-body text-muted-foreground">{action.exampleTranslation}</p>
              )}
            </Part>
          )}
          <Md label="Нотатки" text={action.notes} />
        </>
      )
    case 'create_claude':
      return (
        <>
          <Plain label="Коротко" text={action.summary} />
          <Md label="Текст" text={action.content} />
        </>
      )
    case 'create_fix':
      return (
        <>
          {action.errorText && (
            <Part label="Текст помилки">
              <CodeBlock code={action.errorText} language="text" />
            </Part>
          )}
          <Md label="Причина" text={action.cause} />
          <Md label="Рішення" text={action.solution} />
        </>
      )
    case 'create_library':
      return (
        <>
          <Plain label="Для чого" text={action.purpose} />
          {action.installCmd && (
            <Part label="Встановлення">
              <CodeBlock code={action.installCmd} language="bash" />
            </Part>
          )}
          <Md label="Нотатки" text={action.notes} />
        </>
      )
    case 'create_question':
      return <Md label="Відповідь" text={action.answer} />
    case 'create_template': {
      const vars = templateVariables(action.body)
      return (
        <>
          <Plain label="Коли використовувати" text={action.trigger} />
          <Part label="Текст">
            <TemplateText text={action.body} />
            {vars.length > 0 && (
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-caption text-muted-foreground">Змінні:</span>
                {vars.map((v) => (
                  <Badge key={v} variant="soft" title={`${variableLabel(v)} {${v}}`}>
                    {variableLabel(v)}{' '}
                    <span className="font-mono text-muted-foreground">{`{${v}}`}</span>
                  </Badge>
                ))}
              </div>
            )}
          </Part>
          <Plain label="Нотатка для себе" text={action.note} />
        </>
      )
    }
    case 'create_redflag':
      return (
        <>
          <Plain label="Ознаки" text={action.signs} />
          <Plain label="Що робити" text={action.action} />
        </>
      )
    case 'create_case':
      return (
        <>
          <Plain label="Задача" text={action.problem} />
          <Plain label="Що зроблено" text={action.whatDone} />
          <Plain label="Результат" text={action.result} />
          <Plain label="Текст для платформи" text={action.textEn} />
        </>
      )
    case 'create_bookmark':
      return (
        <>
          {action.url && <p className="truncate text-body text-muted-foreground">{action.url}</p>}
          <Md label="Нотатки" text={action.notes} />
        </>
      )
  }
}
