import type { ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Slider } from '@/components/ui/slider'

/** Reading progress in steps of 5%, saved shortly after the thumb stops. */
export function ProgressSlider({
  value,
  onSave
}: {
  value: number
  onSave: (value: number) => void
}): ReactElement {
  const [draft, setDraft] = useAutosave(value, onSave, 400)
  return (
    <div className="flex h-9 items-center gap-3">
      <Slider
        min={0}
        max={100}
        step={5}
        value={[draft]}
        onValueChange={([v]) => setDraft(v)}
        aria-label="Прогрес"
        className="flex-1"
      />
      <span className="w-10 text-right text-body tabular-nums">{draft}%</span>
    </div>
  )
}
