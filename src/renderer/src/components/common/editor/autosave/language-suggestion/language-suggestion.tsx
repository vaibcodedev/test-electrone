import { useMemo, useState, type ReactElement } from 'react'
import { X } from 'lucide-react'
import { detectLanguage, LANGUAGE_LABEL, type CodeLanguage } from '@/lib/format/code-language'
import { Button } from '@/components/ui/button'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { IconAction } from '@/components/common/actions/icon-action'
import { COMPATIBLE } from '../../../../../lib/format/language-compat'

/**
 * «Схоже на JSON — Перемкнути» under a code editor: shown while editing when the code looks like another of
 * the allowed languages than the selected one. Never switches silently; ✕ hides it for this record.
 */
export function LanguageSuggestion<L extends string>({
  code,
  language,
  languages,
  onSwitch
}: {
  code: string
  language: L
  languages: readonly L[]
  onSwitch: (language: L) => void
}): ReactElement | null {
  // Switching changes the record, so it is offered only after «Редагувати».
  const readOnly = useReadOnly()
  const [dismissed, setDismissed] = useState<string | null>(null)
  const detected = useMemo(() => detectLanguage(code), [code])
  const suggestion =
    detected && (languages as readonly string[]).includes(detected) ? (detected as L) : null
  if (readOnly || !suggestion || suggestion === language || dismissed === suggestion) return null
  if (COMPATIBLE[language]?.includes(suggestion)) return null
  const name = LANGUAGE_LABEL[suggestion as CodeLanguage] ?? suggestion
  return (
    <div className="flex animate-enter items-center gap-2 rounded-xl bg-foreground/5 py-1.5 pr-1.5 pl-3 text-caption">
      <span className="flex-1 text-muted-foreground">
        Схоже на <span className="font-medium text-foreground">{name}</span>
      </span>
      <Button variant="subtle" size="xs" onClick={() => onSwitch(suggestion)}>
        Перемкнути на {name}
      </Button>
      <IconAction label="Сховати підказку" onClick={() => setDismissed(suggestion)}>
        <X />
      </IconAction>
    </div>
  )
}
