import { useId, useState, type ReactElement } from 'react'
import { Link2 } from 'lucide-react'
import { normalizeLinkUrl } from '@shared/url'
import { useApiMutation } from '@/api/query'
import { isLikelyUrl, URL_ERROR } from '@/lib/form/limits'
import { useResetOnOpen } from '@/hooks/form/use-open-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { LIMITS } from '../../model/constants'

/**
 * «Додати посилання» on a bookmark that has none: a small field for the address. Saving it is an ordinary edit of
 * the address — the main process normalises it and reads the site's title and picture in the background.
 */
export function AddLinkButton({ id }: { id: string }): ReactElement {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const fieldId = useId()
  useResetOnOpen(open, () => {
    setText('')
    setTouched(false)
  })
  const update = useApiMutation('bookmarks', 'update', {
    successMessage: 'Посилання додано',
    onSuccess: () => setOpen(false)
  })
  const value = text.trim()
  const valid = !!value && isLikelyUrl(value) && !!normalizeLinkUrl(value)
  const showError = touched && !!value && !valid

  const save = (): void => {
    setTouched(true)
    if (valid && !update.isPending) update.mutate({ id, patch: { url: value } })
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="soft" size="xs" className="shrink-0" data-add-link>
          <Link2 data-icon="inline-start" />
          Додати посилання
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-2">
        <Input
          id={fieldId}
          autoFocus
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          aria-label="Адреса сайту"
          aria-invalid={showError || undefined}
          placeholder="https://example.com"
          maxLength={LIMITS.url}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setTouched(!!value)}
          onKeyDown={(e) => {
            // Enter is the save; a value that is not a link only says why.
            if (e.key !== 'Enter') return
            e.preventDefault()
            save()
          }}
        />
        {showError && <p className="text-caption text-destructive">{URL_ERROR}</p>}
        <Button
          variant="lime"
          size="sm"
          disabled={!valid || update.isPending}
          onClick={save}
          className="self-end"
        >
          {update.isPending && <Spinner data-icon="inline-start" />}
          Зберегти
        </Button>
      </PopoverContent>
    </Popover>
  )
}
