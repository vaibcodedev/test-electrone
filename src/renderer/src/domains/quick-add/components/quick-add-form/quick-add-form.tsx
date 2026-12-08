import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ArrowUp } from 'lucide-react'
import { toast } from 'sonner'
import { ENTITY_META } from '@shared/entity-types'
import { QUICK_ADD_TARGETS, type QuickAddTarget } from '@shared/domain/system'
import { useApiMutation } from '@/api/query'
import { shortTitle } from '@/lib/format/short-title'
import { ENTITY_ICON, QUICK_ADD_PLACE } from '@/app/navigation'
import { useNavVisibility } from '@/hooks/nav/use-nav-visibility'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { PLACEHOLDER, QUICK_LIMITS, TARGET_LABEL, TYPE_CHIP } from '../../model/quick-add'
import { DisabledHint } from '@/components/common/form/disabled-hint'

/**
 * One-line capture used by both the global-hotkey popup window and the in-app dialog.
 * Tab / Shift+Tab switches the target, Enter saves, Shift+Enter adds a line, Esc closes.
 */
export function QuickAddForm({
  onDone,
  onOpen,
  initialTarget,
  initialText
}: {
  onDone: () => void
  /** In-app dialog: a success toast with «Відкрити». The popup window closes at once and shows none. */
  onOpen?: (route: string) => void
  initialTarget?: QuickAddTarget
  initialText?: string
}): ReactElement {
  const { isShown } = useNavVisibility()
  // Only targets whose section is in the menu; none shown (every one of them hidden) — all of them, the form is
  // never empty.
  const shownTargets = QUICK_ADD_TARGETS.filter((t) => isShown(QUICK_ADD_PLACE[t]))
  const targets: readonly QuickAddTarget[] =
    shownTargets.length > 0 ? shownTargets : QUICK_ADD_TARGETS
  const [picked, setTarget] = useState<QuickAddTarget>(initialTarget ?? 'idea')
  // Chosen during render, not in an effect: settings that arrive late can't leave a hidden chip selected.
  const target = targets.includes(picked) ? picked : targets[0]
  const [text, setText] = useState(initialText ?? '')
  const add = useApiMutation('app', 'quickAdd')
  const ref = useRef<HTMLTextAreaElement>(null)

  // Focus follows the target switch (Tab, chips); on mount it puts the popup window's caret in the field.
  useEffect(() => {
    ref.current?.focus()
  }, [target])

  const submit = (): void => {
    if (!text.trim() || add.isPending) return
    add.mutate(
      { target, text },
      {
        onSuccess: (created) => {
          // The popup window hides at once: a toast there was only seen at the next opening.
          if (onOpen) {
            const route = ENTITY_META[created.type].route(created.id)
            const title = shortTitle(created.title)
            const action = { action: { label: 'Відкрити', onClick: () => onOpen(route) } }
            // A link that is already a bookmark: nothing new was made — the saved one is offered instead.
            if (created.existing) toast.info(`Вже збережено: ${title}`, action)
            // Same word as the chip it went with («Завдання», not «Картка»); «ШІ-база» is a place, not a record.
            else
              toast.success(
                target === 'claude'
                  ? `Додано в ШІ-базу: ${title}`
                  : `Додано: ${TARGET_LABEL[target]} — ${title}`,
                action
              )
          }
          setText('')
          onDone()
        }
      }
    )
  }

  const cycle = (dir: 1 | -1): void => {
    const i = targets.indexOf(target)
    setTarget(targets[(i + dir + targets.length) % targets.length])
  }

  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup
        type="single"
        variant="chip"
        size="sm"
        value={target}
        onValueChange={(v) => v && setTarget(v as QuickAddTarget)}
        aria-label="Куди додати"
      >
        {targets.map((t) => {
          const Icon = ENTITY_ICON[t]
          return (
            <ToggleGroupItem key={t} value={t} className={TYPE_CHIP}>
              <Icon />
              {TARGET_LABEL[t]}
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <InputGroup className="rounded-2xl">
        <InputGroupTextarea
          ref={ref}
          aria-label={`Текст: ${TARGET_LABEL[target]}`}
          value={text}
          rows={2}
          maxLength={QUICK_LIMITS.text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDER[target]}
          // 8.5rem: the popup window is 360px high, and a taller field ate its bottom padding.
          className="max-h-34 min-h-12 px-4 text-lead"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            } else if (e.key === 'Tab') {
              e.preventDefault()
              cycle(e.shiftKey ? -1 : 1)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              onDone()
            }
          }}
        />
        <InputGroupAddon align="inline-end" className="self-end pb-2">
          <DisabledHint label="Зберегти · Enter">
            <InputGroupButton
              size="icon-sm"
              variant="default"
              className="size-10 rounded-full"
              disabled={!text.trim() || add.isPending}
              onClick={submit}
              aria-label="Зберегти"
            >
              {add.isPending ? <Spinner /> : <ArrowUp />}
            </InputGroupButton>
          </DisabledHint>
        </InputGroupAddon>
      </InputGroup>
      <div className="flex flex-wrap items-center gap-3 text-meta text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Kbd>Enter</Kbd> зберегти
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Tab</Kbd> змінити тип
        </span>
        <span className="flex items-center gap-1.5">
          <KbdGroup>
            <Kbd>Shift</Kbd>
            <Kbd>Enter</Kbd>
          </KbdGroup>
          новий рядок
        </span>
      </div>
    </div>
  )
}
