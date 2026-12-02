import { useState, type ReactElement } from 'react'
import { useResetOnOpen } from '@/hooks/form/use-open-session'
import { Plus } from 'lucide-react'
import { proposalInputSchema, type Platform, type Proposal } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

const TITLE_MAX = limitsOf(proposalInputSchema).jobTitle

/**
 * Lime «+ Відгук» with a one-field popover. It lives in the platform page header (`N` presses it there);
 * `open` is controlled so the overview (`?new=1`) and the empty state can open it.
 */
export function NewProposalButton({
  platform,
  open,
  onOpenChange,
  onCreated
}: {
  platform: Platform
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (p: Proposal) => void
}): ReactElement {
  const [title, setTitle] = useState('')
  // Every opening starts empty, also after Esc or a click outside (reset on opening, not on closing).
  useResetOnOpen(open, () => setTitle(''))
  const create = useApiMutation('proposals', 'create', {
    onSuccess: (p) => {
      onOpenChange(false)
      onCreated(p)
    }
  })
  const submit = (): void => {
    if (!title.trim() || create.isPending) return
    create.mutate({
      platformId: platform.id,
      jobTitle: title.trim(),
      status: 'sent',
      feePercent: null
    })
  }
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="lime">
          <Plus /> Відгук
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 rounded-2xl p-3">
        <InputGroup>
          <InputGroupInput
            autoFocus
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submit()
              }
            }}
            placeholder="Назва вакансії"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="xs"
              variant="default"
              disabled={!title.trim() || create.isPending}
              onClick={submit}
            >
              Додати
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <p className="mt-2 px-1 text-caption text-muted-foreground">
          {platform.creditsName
            ? `Решту — ставку, ${platform.creditsName}, клієнта — заповніть у картці.`
            : 'Решту — ставку й клієнта — заповніть у картці.'}
        </p>
      </PopoverContent>
    </Popover>
  )
}
