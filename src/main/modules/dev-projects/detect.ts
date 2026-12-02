/** What a project folder is: package.json, package manager, framework. */

import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import type { PackageManager } from '@shared/domain/dev'

export function readPackage(
  path: string
): { scripts: Record<string, string>; deps: Record<string, string> } | null {
  try {
    const pkg = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    return { scripts: pkg.scripts ?? {}, deps: { ...pkg.dependencies, ...pkg.devDependencies } }
  } catch {
    return null
  }
}

export function detectPm(path: string): PackageManager | null {
  if (existsSync(join(path, 'pnpm-lock.yaml'))) return 'pnpm'
  if (existsSync(join(path, 'yarn.lock'))) return 'yarn'
  if (existsSync(join(path, 'bun.lockb')) || existsSync(join(path, 'bun.lock'))) return 'bun'
  if (existsSync(join(path, 'package.json'))) return 'npm'
  return null
}

export function detectFramework(deps: Record<string, string>): string | null {
  const has = (n: string): boolean => n in deps
  if (has('@shopify/hydrogen')) return 'Hydrogen'
  if (has('next')) return 'Next.js'
  if (has('nuxt')) return 'Nuxt'
  if (has('astro')) return 'Astro'
  if (has('@remix-run/react') || has('react-router'))
    return has('electron') ? 'Electron' : 'React Router'
  if (has('electron')) return 'Electron'
  if (has('@sveltejs/kit')) return 'SvelteKit'
  if (has('vite')) return has('react') ? 'Vite + React' : has('vue') ? 'Vite + Vue' : 'Vite'
  if (has('react')) return 'React'
  if (has('express') || has('fastify') || has('hono')) return 'Node API'
  return null
}
