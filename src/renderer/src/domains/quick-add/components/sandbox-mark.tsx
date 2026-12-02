import type { ReactElement } from 'react'
import { isSandbox } from '@/lib/platform/profile'
import { Badge } from '@/components/ui/badge'

/** «Тест» next to the title in «Тестовий режим»: a quick thought must not land in the test data unnoticed. */
export function SandboxMark(): ReactElement | null {
  return isSandbox ? <Badge variant="warn">Тест</Badge> : null
}
