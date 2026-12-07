// PostToolUse hook for Edit and Write: formats the changed file with the project's Prettier (.prettierignore applies).
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

let input = ''
for await (const chunk of process.stdin) input += chunk
const file = JSON.parse(input).tool_input?.file_path
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const prettier = join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs')

const inside = file && !relative(root, resolve(file)).startsWith('..')
if (inside && /\.(tsx?|[cm]?js|json|css|ya?ml)$/.test(file) && existsSync(prettier)) {
  try {
    execFileSync(process.execPath, [prettier, '--write', '--ignore-unknown', resolve(file)], {
      cwd: root,
      stdio: 'ignore'
    })
  } catch {
    // A half-written file does not parse yet: the next edit or format:check catches it.
  }
}
