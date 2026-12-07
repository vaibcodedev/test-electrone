import type { UseQueryResult } from '@tanstack/react-query'
import { toast } from 'sonner'
import { SEED_SET_META, type SandboxInfo, type SeedSet } from '@shared/domain/sandbox'
import { flushAndSettle, useApi, useApiMutation } from '@/api/query'
import { plural } from '@/lib/format/format'

const RECORD_FORMS: [string, string, string] = ['запис', 'записи', 'записів']
/** While a set is written, the state is asked this often (progress in the settings and on the sidebar plate). */
const FILL_POLL_MS = 700

/** Texts of the «Перейти» / «Вийти» confirms: one source for the settings section and the sidebar plate. */
export function switchConfirmText(info: SandboxInfo | undefined): {
  title: string
  description: string
} {
  const scripts =
    info && info.runningScripts > 0 ? ' Запущені скрипти в «Розробці» буде зупинено.' : ''
  if (info?.profile === 'sandbox') {
    return {
      title: 'Вийти з тестового режиму?',
      description: `Vault перезапуститься з вашими основними даними. Тестові лишаться тут — до них можна повернутися.${scripts}`
    }
  }
  return {
    title: 'Перейти в тестовий режим?',
    description: `${
      info?.exists
        ? 'Vault перезапуститься з тестовими даними, які ви створили раніше. Ваші дані не зміняться.'
        : 'Vault перезапуститься з новою тестовою базою. Усе, що ви там створите, у ваші дані не потрапить.'
    }${scripts}`
  }
}

/**
 * «Тестовий режим»: state from main and the actions. Every relaunch first saves the pending autosaves
 * (flushAndSettle): a failed save stops it, so no edit is lost on the way.
 */
export interface SandboxState {
  info: UseQueryResult<SandboxInfo>
  /** Main → sandbox or sandbox → main, by the current profile. */
  switchProfile: () => void
  /** Sandbox only: relaunch with a fresh test database. */
  resetSandbox: () => void
  /** Main only: delete the test folder now (nothing to save first: it is not open). */
  clearSandbox: () => void
  /** Sandbox only: write a set into the open test database (no relaunch). */
  fillSet: (set: SeedSet) => void
  /** Sandbox only: relaunch with a wiped test database and `set` written on the start. */
  reseed: (set: SeedSet) => void
  /** A fill was asked or is running in main (also after a relaunch with a set). */
  filling: boolean
  clearing: boolean
  switching: boolean
}

export function useSandbox(): SandboxState {
  const info = useApi('sandbox', 'info', undefined, {
    refetchInterval: (q) => (q.state.data?.filling ? FILL_POLL_MS : false)
  })
  const enter = useApiMutation('sandbox', 'enter')
  const exit = useApiMutation('sandbox', 'exit')
  const clear = useApiMutation('sandbox', 'clear')
  const reseed = useApiMutation('sandbox', 'reseed')
  const fill = useApiMutation('sandbox', 'fill', {
    onSuccess: ({ created }, set) =>
      toast.success(
        `Набір «${SEED_SET_META[set].label}» додано: ${created} ${plural(created, RECORD_FORMS)}`
      )
  })

  const relaunch = async (action: 'switch' | 'reset' | SeedSet): Promise<void> => {
    const { failed } = await flushAndSettle()
    if (failed > 0) {
      toast.error('Не всі зміни збережено — перевірте відкриті записи й спробуйте ще раз')
      return
    }
    if (action === 'reset') clear.mutate(undefined)
    else if (action !== 'switch') reseed.mutate(action)
    else if (info.data?.profile === 'sandbox') exit.mutate(undefined)
    else enter.mutate(undefined)
  }

  return {
    info,
    switchProfile: () => void relaunch('switch'),
    resetSandbox: () => void relaunch('reset'),
    clearSandbox: () =>
      clear.mutate(undefined, { onSuccess: () => toast.success('Тестові дані очищено') }),
    fillSet: (set) => {
      fill.mutate(set)
      // Main marks the set as being written before its first await: the progress polling starts at once.
      void info.refetch()
    },
    reseed: (set) => void relaunch(set),
    filling: fill.isPending || !!info.data?.filling,
    clearing: clear.isPending || reseed.isPending,
    switching: enter.isPending || exit.isPending || reseed.isPending
  }
}
