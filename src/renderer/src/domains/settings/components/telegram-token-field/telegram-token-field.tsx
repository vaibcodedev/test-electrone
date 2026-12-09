import { useRef, useState, type ReactElement } from 'react'
import { ExternalLink, Eye, EyeOff, KeyRound } from 'lucide-react'
import { TOKEN_FORMAT_ERROR } from '@shared/domain/telegram'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { IconAction } from '@/components/common/actions/icon-action'
import { Field } from '@/components/common/form/field'
import { isTokenFormat, TOKEN_MAX } from '../../model/telegram'

const BOTFATHER_URL = 'https://t.me/BotFather'

/**
 * The bot's token: three steps of how to get one, a password field with «Показати», and «Зберегти», which checks
 * the token with Telegram first. `onCancel` — replacing a saved token: the field can be closed again.
 */
export function TelegramTokenField({ onCancel }: { onCancel?: () => void }): ReactElement {
  const [token, setToken] = useState('')
  const [shown, setShown] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const save = useApiMutation('telegram', 'saveToken', {
    // The reason is shown under the field, not in a toast.
    silent: true,
    successMessage: 'Бота підключено — тепер прив’яжіть свій чат',
    onSuccess: () => {
      setToken('')
      setError(null)
      onCancel?.()
    },
    onError: (e) => setError(e.message)
  })
  const submit = (): void => {
    if (save.isPending) return
    const value = token.trim()
    const problem = !value
      ? 'Вставте токен від @BotFather'
      : isTokenFormat(value)
        ? null
        : TOKEN_FORMAT_ERROR
    if (problem) {
      setError(problem)
      inputRef.current?.focus()
      return
    }
    save.mutate({ token: value })
  }
  return (
    <div className="flex flex-col gap-2 px-1">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-caption text-muted-foreground">
        <li>
          Відкрийте{' '}
          <Button
            variant="link"
            className="text-caption"
            onClick={() => void openUrl(BOTFATHER_URL)}
          >
            @BotFather <ExternalLink data-icon="inline-end" />
          </Button>{' '}
          у Telegram.
        </li>
        <li>Надішліть йому /newbot, придумайте назву й ім’я бота (закінчується на «bot»).</li>
        <li>Скопіюйте токен, який він надішле, і вставте сюди.</li>
      </ol>
      <Field
        label="Токен бота"
        htmlFor="telegram-token"
        hint="Зберігається зашифрованим ключем Windows лише на цьому комп’ютері й нікуди не передається, крім Telegram."
        error={error ?? undefined}
      >
        <div className="flex items-center gap-2">
          <InputGroup className="h-9 flex-1 bg-card">
            <InputGroupAddon>
              <KeyRound />
            </InputGroupAddon>
            <InputGroupInput
              id="telegram-token"
              ref={inputRef}
              type={shown ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              value={token}
              maxLength={TOKEN_MAX}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? 'telegram-token-error' : 'telegram-token-hint'}
              placeholder="123456789:AA…"
              onChange={(e) => {
                setToken(e.target.value)
                setError(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
            <InputGroupAddon align="inline-end">
              <IconAction
                label={shown ? 'Сховати токен' : 'Показати токен'}
                aria-pressed={shown}
                onClick={() => setShown((v) => !v)}
              >
                {shown ? <EyeOff /> : <Eye />}
              </IconAction>
            </InputGroupAddon>
          </InputGroup>
          <Button variant="subtle" disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Перевіряю…' : 'Зберегти'}
          </Button>
          {onCancel && (
            <Button variant="soft" onClick={onCancel}>
              Скасувати
            </Button>
          )}
        </div>
      </Field>
    </div>
  )
}
