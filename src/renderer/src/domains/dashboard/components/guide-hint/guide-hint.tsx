import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { BookOpen, X } from 'lucide-react'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const GUIDE_HINT_KEY = 'vault-guide-hint-dismissed'

/** First-run hint pointing to the guide; dismissed forever via localStorage. */
export function GuideHint(): ReactElement | null {
  const navigate = useNavigate()
  const [hidden, setHidden] = useState(() => localStorage.getItem(GUIDE_HINT_KEY) === '1')
  if (hidden) return null
  const dismiss = (): void => {
    localStorage.setItem(GUIDE_HINT_KEY, '1')
    setHidden(true)
  }
  return (
    // A container of its own: narrower than 36rem the button goes under the text (it drew over it), ✕ stays in
    // the corner.
    <Card className="@container/hint col-span-12 bg-lime-soft px-5 py-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 @xl/hint:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
        <span className="col-start-1 row-start-1 grid size-10 shrink-0 place-items-center rounded-full bg-card">
          <BookOpen className="size-6" />
        </span>
        <div className="col-start-2 row-start-1">
          <div className="text-lead font-medium">Уперше тут?</div>
          <div className="text-body text-muted-foreground">
            Гайд на кілька хвилин: розділи, гарячі клавіші й де лежать ваші дані.
          </div>
        </div>
        <Button
          variant="soft"
          className="col-start-2 row-start-2 justify-self-start @xl/hint:col-start-3 @xl/hint:row-start-1"
          onClick={() => navigate('/guide')}
        >
          Відкрити гайд
        </Button>
        <IconAction
          label="Сховати підказку"
          size="icon-sm"
          className="col-start-3 row-start-1 self-start @xl/hint:col-start-4 @xl/hint:self-center"
          onClick={dismiss}
        >
          <X />
        </IconAction>
      </div>
    </Card>
  )
}
