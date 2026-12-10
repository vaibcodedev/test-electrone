/**
 * Imported first. Zod's JIT probes `new Function`, which the CSP forbids (a violation on every start): switched off
 * before any schema is built. Light and dark follow the system.
 */
import { z } from 'zod'

z.config({ jitless: true })

const dark = window.matchMedia('(prefers-color-scheme: dark)')
const apply = (): void => void document.documentElement.classList.toggle('dark', dark.matches)
apply()
dark.addEventListener('change', apply)
