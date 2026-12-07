// PreToolUse hook for Bash and PowerShell: blocks the commands that have already broken things in this project.
// Exit 2 = blocked, the text on stderr goes back to Claude.

const RULES = [
  [
    /^npx(\.cmd)?\s+(-y\s+)?(vitest|electron-vite)\b/,
    'Не напряму через npx: на Windows шлях c:\\ проти C:\\ дає дві копії. Запускайте npm test / npm run build / npm run dev.'
  ],
  [
    /^git\s+push\b.*\s--tags\b/,
    'git push --tags заборонено: теги створює GitHub під час публікації.'
  ],
  [
    /^(Remove-Item|rm|rmdir)\b(?=.*node_modules)(?=.*\s-(Recurse|rf|r|fr)\b)/i,
    'Рекурсивне видалення node_modules заборонено: це може бути junction на основну копію. Junction видаляється [System.IO.Directory]::Delete(шлях).'
  ]
]

let input = ''
for await (const chunk of process.stdin) input += chunk
const command = JSON.parse(input).tool_input?.command ?? ''

// Heredoc bodies, here-strings and quoted arguments are data, not commands.
const code = command
  .replace(/<<-?\s*'?(\w+)'?[^\n]*\n[\s\S]*?\n\1(?=\n|$)/g, '')
  .replace(/@'\n[\s\S]*?\n'@/g, '')
  .replace(/'[^']*'|"(\\.|[^"\\])*"/g, '""')

for (const part of code.split(/&&|\|\||[;|\n]/)) {
  // Leading `VAR=x` and `$env:X = …` do not change what runs.
  const cmd = part.trim().replace(/^(\w+=\S+\s+)+/, '')
  const hit = RULES.find(([pattern]) => pattern.test(cmd))
  if (hit) {
    process.stderr.write(hit[1])
    process.exit(2)
  }
}
