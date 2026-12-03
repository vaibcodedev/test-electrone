import { useId, type ReactElement } from 'react'
import { AI_ACTION_SCHEMAS, AI_ACTIONS, type AiAction } from '@shared/domain/ai-actions'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/common/form/field'
import { limitsOf } from '@/lib/form/limits'
import { cn } from '@/lib/utils'
import { isList, rawOf, type RawEdits } from '../../model/action-text'

/**
 * The fields «Змінити» offers for this action, with the module form's limits (maxLength from the action's own
 * schema; Field shows the counter near the limit). Edits stay raw text until «Застосувати».
 */
export function ActionEditor({
  action,
  raw,
  onChange
}: {
  action: AiAction
  raw: RawEdits
  onChange: (key: string, value: string) => void
}): ReactElement {
  const base = useId()
  const limits = limitsOf(AI_ACTION_SCHEMAS[action.type]) as Record<string, number | undefined>
  return (
    <div className="flex flex-col gap-4">
      {AI_ACTIONS[action.type].edit.map((f, i) => {
        const id = `${base}-${f.key}`
        const value = f.key in raw ? raw[f.key] : rawOf(action, f)
        const common = {
          id,
          value,
          maxLength: isList(f) ? undefined : limits[f.key],
          placeholder: f.placeholder,
          autoFocus: i === 0,
          'aria-required': f.required || undefined,
          onChange: (e: { target: { value: string } }) => onChange(f.key, e.target.value)
        }
        return (
          <Field key={f.key} label={f.label} htmlFor={id}>
            {f.input === 'line' || f.input === 'list' ? (
              <Input {...common} />
            ) : (
              <Textarea
                {...common}
                className={cn(
                  f.input === 'code' && 'font-mono text-caption',
                  (f.input === 'markdown' || f.input === 'code') && 'min-h-40'
                )}
              />
            )}
          </Field>
        )
      })}
    </div>
  )
}
