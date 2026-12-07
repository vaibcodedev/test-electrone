import { useState, type ReactElement } from 'react'
import { Database } from 'lucide-react'
import { SEED_SET_META, SEED_SETS, type SandboxInfo, type SeedSet } from '@shared/domain/sandbox'
import { Confirm } from '@/components/common/feedback/confirm'
import { ProgressLine } from '@/components/common/data/progress-line'
import { SettingsRow } from '@/components/common/form/settings-section'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { devSeedCommand, seedHint } from './model'

export interface SeedSetRowProps {
  info: Pick<SandboxInfo, 'seeded' | 'filling' | 'canSwitch'>
  /** A fill was asked or runs in main: the controls wait. */
  filling: boolean
  /** A relaunch is on its way. */
  busy: boolean
  onFill: (set: SeedSet) => void
  onReseed: (set: SeedSet) => void
}

/**
 * «Тестовий режим» → «Набір даних»: pick a set; an untouched test database is filled in place (also under
 * `npm run dev`), otherwise «Заповнити заново» wipes it and relaunches with the set (confirm first).
 */
export function SeedSetRow({
  info,
  filling,
  busy,
  onFill,
  onReseed
}: SeedSetRowProps): ReactElement {
  const [set, setSet] = useState<SeedSet>('states')
  const inPlace = info.seeded.length === 0 && set !== 'empty'
  const label = SEED_SET_META[set].label
  const progress = info.filling
  return (
    <>
      <SettingsRow
        label="Набір даних"
        hint={
          <span className="wrap-anywhere">
            {seedHint(info, set)}
            {!inPlace && !info.canSwitch && (
              <>
                {' '}
                У режимі розробки перезапуск не працює: закрийте Vault і запустіть{' '}
                <code className="font-mono">{devSeedCommand(set)}</code>
              </>
            )}
          </span>
        }
      >
        {(id) => (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Select value={set} onValueChange={(v) => setSet(v as SeedSet)} disabled={filling}>
              <SelectTrigger id={id} size="sm" className="w-36 bg-card" data-seed-set>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SEED_SETS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {SEED_SET_META[s].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {inPlace ? (
              <Button variant="outline" size="sm" disabled={filling} onClick={() => onFill(set)}>
                {filling ? <Spinner /> : <Database />} Заповнити
              </Button>
            ) : (
              <Confirm
                tone="default"
                title="Заповнити тестову базу заново?"
                description={`Тестова база, файли й бекапи видаляться, Vault перезапуститься й заповнить базу набором «${label}». Ваші основні дані не зміняться.`}
                confirmLabel="Очистити й заповнити"
                onConfirm={() => onReseed(set)}
              >
                <Button variant="outline" size="sm" disabled={!info.canSwitch || filling || busy}>
                  {filling ? <Spinner /> : <Database />} Заповнити заново
                </Button>
              </Confirm>
            )}
          </div>
        )}
      </SettingsRow>
      {progress && (
        <ProgressLine
          className="px-3"
          value={progress.done}
          total={progress.total}
          continuous
          label={`Заповнюємо «${SEED_SET_META[progress.set].label}»: ${progress.step} · готово ${progress.done} з ${progress.total}`}
        />
      )}
    </>
  )
}
