import { useId, useMemo, useState, type ReactElement } from 'react'
import { MAX } from '@shared/domain/limits'
import {
  fillTemplate,
  templateVariables,
  variableLabel,
  versionLabel
} from '@shared/domain/freelance'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { Segmented } from '@/components/common/form/segmented'
import { CopyButton } from '../copy-button'

export interface TemplateVersionText {
  name: string
  body: string
}

/**
 * A template's text the way «Скопіювати» on the computer fills it (TemplateFillDialog): the versions to switch, one
 * field per {variable} (its Ukrainian name and the raw `{name}`), the finished text under them, and «Скопіювати»
 * takes that text. Empty variables stay in braces; what was typed stays when the version changes.
 */
export function TemplateFill({ versions }: { versions: TemplateVersionText[] }): ReactElement {
  const id = useId()
  // Like the computer: start on the first version that has text.
  const [version, setVersion] = useState(() =>
    Math.max(
      0,
      versions.findIndex((v) => v.body.trim())
    )
  )
  const text = versions[version]?.body ?? ''
  const vars = useMemo(() => templateVariables(text), [text])
  const [values, setValues] = useState<Record<string, string>>({})
  const filled = fillTemplate(text, values)
  return (
    <section className="flex flex-col gap-4" aria-label="Текст шаблону">
      {versions.length > 1 && (
        <Segmented
          label="Версія"
          size="touch"
          wrap
          value={String(version)}
          onChange={(v) => setVersion(Number(v))}
          options={versions.map((v, i) => ({ value: String(i), label: versionLabel(v.name) }))}
        />
      )}
      {vars.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-caption text-muted-foreground">
            Заповніть змінні — порожні лишаться у фігурних дужках.
          </p>
          {vars.map((v) => (
            <Field key={v} className="gap-1.5">
              <FieldLabel
                htmlFor={`${id}-${v}`}
                className="flex w-full min-w-0 flex-wrap items-baseline justify-between gap-x-2"
              >
                <span className="min-w-0">{variableLabel(v)}</span>
                <span className="min-w-0 truncate font-mono text-meta font-normal text-muted-foreground">
                  {`{${v}}`}
                </span>
              </FieldLabel>
              <Input
                id={`${id}-${v}`}
                value={values[v] ?? ''}
                maxLength={MAX.title}
                enterKeyHint="next"
                autoComplete="off"
                onChange={(e) => setValues((s) => ({ ...s, [v]: e.target.value }))}
                className="h-11"
              />
            </Field>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h2 className="text-caption leading-snug font-semibold text-muted-foreground">
          {vars.length ? 'Готовий текст' : 'Текст'}
        </h2>
        <p className="selectable rounded-3xl bg-surface px-4 py-3.5 text-body leading-relaxed whitespace-pre-wrap wrap-anywhere">
          {filled}
        </p>
        <CopyButton text={filled} />
      </div>
    </section>
  )
}
