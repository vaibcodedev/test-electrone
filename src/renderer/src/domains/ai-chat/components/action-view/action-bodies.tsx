import type { ReactElement } from 'react'
import type { AiActionOf, AiActionType } from '@shared/domain/ai-actions'
import type { AiActionPreview } from '@shared/domain/ai-chat'
import { templateVariables, variableLabel } from '@shared/domain/freelance'
import { Badge } from '@/components/ui/badge'
import { CodeBlock } from '@/components/common/editor/code-block'
import { Markdown } from '@/components/common/editor/markdown'
import { CheckRows } from './check-rows'
import { MdPart } from './md-part'
import { Part } from './part'
import { PlainPart } from './plain-part'
import { TemplateText } from './template-text'

/** How the full preview draws one kind of action under its title. */
type BodyRenderer<K extends AiActionType> = (
  action: AiActionOf<K>,
  preview: AiActionPreview
) => ReactElement | null

/**
 * The preview body of every action kind of AI_ACTIONS (shared, without React): a new kind there fails the type check
 * here until it gets its body.
 */
export const ACTION_BODIES: { [K in AiActionType]: BodyRenderer<K> } = {
  create_checklist: (action) => (
    <>
      {action.description && (
        <p className="text-body text-muted-foreground whitespace-pre-wrap">{action.description}</p>
      )}
      {action.sections.map((s, i) => (
        <section key={i} className="flex flex-col gap-1">
          <h3 className="px-1 font-display text-heading">{s.title || 'Без розділу'}</h3>
          <CheckRows items={s.items} />
        </section>
      ))}
    </>
  ),
  create_idea: (action) => <MdPart label="Текст" text={action.body} />,
  create_note: (action) => <MdPart label="Текст" text={action.body} />,
  append_text: (action, preview) => (
    <Part label={`Буде додано в кінець запису «${preview.title}»`}>
      <Markdown source={action.text} untrusted />
    </Part>
  ),
  add_tags: (action, preview) => (
    <Part label={`Мітки для «${preview.title}»`}>
      <div className="flex flex-wrap gap-1.5">
        {action.tags.map((t) => (
          <Badge key={t} variant="soft">
            {t}
          </Badge>
        ))}
      </div>
    </Part>
  ),
  create_snippet: (action) => (
    <>
      <PlainPart label="Опис" text={action.description} />
      <Part label="Код">
        <CodeBlock code={action.code || ' '} language={action.language} />
      </Part>
    </>
  ),
  create_component: (action) => (
    <>
      <PlainPart label="Опис" text={action.description} />
      <Part label="Код">
        <CodeBlock code={action.code || ' '} language={action.language} />
      </Part>
    </>
  ),
  create_card: (action) => (
    <>
      <MdPart label="Опис" text={action.description} />
      {action.checks.length > 0 && (
        <Part label="Підзадачі">
          <CheckRows items={action.checks} />
        </Part>
      )}
    </>
  ),
  create_event: (action) => <PlainPart label="Опис" text={action.description} />,
  create_board: (action) => (
    <>
      <PlainPart label="Опис" text={action.description} />
      <Part label="Колонки">
        <div className="flex flex-wrap gap-1.5">
          {(action.columns.length ? action.columns : ['Беклог', 'У роботі', 'Рев’ю', 'Готово']).map(
            (c, i) => (
              <Badge key={i} variant="soft">
                {c}
              </Badge>
            )
          )}
        </div>
      </Part>
    </>
  ),
  create_word: (action) => (
    <>
      {action.transcription && (
        <p className="text-body text-muted-foreground">[{action.transcription}]</p>
      )}
      <PlainPart label="Переклад" text={action.translation} />
      {action.example && (
        <Part label="Приклад">
          <p className="text-lead italic">{action.example}</p>
          {action.exampleTranslation && (
            <p className="text-body text-muted-foreground">{action.exampleTranslation}</p>
          )}
        </Part>
      )}
      <MdPart label="Нотатки" text={action.notes} />
    </>
  ),
  create_claude: (action) => (
    <>
      <PlainPart label="Про що це" text={action.summary} />
      <MdPart label="Текст" text={action.content} />
    </>
  ),
  create_problem: (action) => (
    <>
      <MdPart label="Рішення" text={action.solution} />
      <MdPart label="Чому так" text={action.cause} />
      {action.errorText && (
        <Part label="Текст помилки">
          <CodeBlock code={action.errorText} language="text" />
        </Part>
      )}
    </>
  ),
  create_library: (action) => (
    <>
      <PlainPart label="Для чого" text={action.purpose} />
      {action.installCmd && (
        <Part label="Встановлення">
          <CodeBlock code={action.installCmd} language="bash" />
        </Part>
      )}
      <MdPart label="Нотатки" text={action.notes} />
    </>
  ),
  create_question: (action) => <MdPart label="Відповідь" text={action.answer} />,
  create_template: (action) => {
    const vars = templateVariables(action.body)
    return (
      <>
        <PlainPart label="Коли використовувати" text={action.trigger} />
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
        <PlainPart label="Нотатка для себе" text={action.note} />
      </>
    )
  },
  create_redflag: (action) => (
    <>
      <PlainPart label="Як розпізнати" text={action.signs} />
      <PlainPart label="Що робити" text={action.action} />
    </>
  ),
  create_case: (action) => (
    <>
      <PlainPart label="Завдання клієнта" text={action.problem} />
      <PlainPart label="Що зроблено" text={action.whatDone} />
      <PlainPart label="Результат" text={action.result} />
      <PlainPart label="Текст для платформи" text={action.textEn} />
    </>
  ),
  create_bookmark: (action) => (
    <>
      {action.url && <p className="truncate text-body text-muted-foreground">{action.url}</p>}
      <MdPart label="Нотатки" text={action.notes} />
    </>
  )
}
