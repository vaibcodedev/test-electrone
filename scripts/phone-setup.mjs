/**
 * «Телефон»: puts the Vault Worker on the person's own free Cloudflare account, once.
 *
 *   npm run phone:setup    — sign in (browser), create the D1 database, apply its migrations, deploy the Worker with
 *                            the phone app, set a NEW owner key and print the address and the setup code for
 *                            «Налаштування › Телефон». Run again to replace the owner key (paste the new code).
 *   npm run phone:deploy   — the same without a new key: updates the Worker and the phone app only.
 *
 * Secrets never touch a file: the owner key goes to `wrangler secret put` through stdin and is printed once inside
 * the setup code. The database id is written to cloud/wrangler.generated.jsonc (not in git) — it is not a secret.
 * Wrangler's own usage metrics are switched off for these runs.
 */
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLOUD = join(ROOT, 'cloud')
const BASE_CONFIG = join(CLOUD, 'wrangler.jsonc')
const CONFIG = join(CLOUD, 'wrangler.generated.jsonc')
const ASSETS = join(CLOUD, 'pwa-dist')
const WRANGLER = join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
const DB_NAME = 'vault-phone'
/** The same format as src/shared/domain/phone/pairing.ts (encodeSetupCode). */
const SETUP_PREFIX = 'VAULT-SETUP-1'
const PROTOCOL = 1

const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' }
const deployOnly = process.argv.includes('--deploy-only')

function fail(message) {
  console.error(`\n✗ ${message}`)
  process.exit(1)
}

/** Wrangler with the terminal attached (sign-in, prompts); a non-zero exit stops the setup. */
function run(args, what, input) {
  const r = spawnSync(process.execPath, [WRANGLER, ...args], {
    cwd: ROOT,
    env,
    stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
    input
  })
  if (r.status !== 0) fail(`${what}: wrangler завершився з помилкою (код ${r.status}).`)
}

/** Wrangler's output as text (no prompts expected). */
function capture(args) {
  const r = spawnSync(process.execPath, [WRANGLER, ...args], { cwd: ROOT, env, encoding: 'utf8' })
  return { ok: r.status === 0, out: r.stdout ?? '' }
}

/** Runs wrangler and shows its output while keeping a copy (to find the address after deploy). */
function tee(args, what) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [WRANGLER, ...args], {
      cwd: ROOT,
      env,
      stdio: ['inherit', 'pipe', 'inherit']
    })
    let out = ''
    child.stdout.on('data', (b) => {
      out += b.toString()
      process.stdout.write(b)
    })
    child.on('close', (code) => {
      if (code !== 0) fail(`${what}: wrangler завершився з помилкою (код ${code}).`)
      done(out)
    })
  })
}

function databaseId() {
  const r = capture(['d1', 'list', '--json'])
  if (!r.ok) fail('Не вдалося отримати список баз D1.')
  let list
  try {
    list = JSON.parse(r.out.slice(r.out.indexOf('[')))
  } catch {
    fail('Wrangler повернув незрозумілий список баз D1.')
  }
  return list.find((d) => d.name === DB_NAME)?.uuid ?? null
}

function writeConfig(id) {
  // Comments in wrangler.jsonc are whole lines only.
  const text = readFileSync(BASE_CONFIG, 'utf8')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n')
  const config = JSON.parse(text.replace(/,(\s*[}\]])/g, '$1'))
  config.$schema = '../node_modules/wrangler/config-schema.json'
  config.d1_databases[0].database_id = id
  writeFileSync(
    CONFIG,
    `// Written by npm run phone:setup — do not edit, do not commit.\n${JSON.stringify(config, null, 2)}\n`
  )
}

function ensureAssets() {
  if (existsSync(join(ASSETS, 'index.html'))) return
  mkdirSync(ASSETS, { recursive: true })
  writeFileSync(
    join(ASSETS, 'index.html'),
    '<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
      '<title>Vault</title><p>Застосунок для телефона ще не зібрано. Запустіть npm run phone:deploy після його збірки.</p></html>\n'
  )
}

async function askUrl() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(
    'Не знайшов адресу у виводі wrangler. Вставте адресу Worker (https://…workers.dev): '
  )
  rl.close()
  return answer.trim()
}

async function main() {
  if (!existsSync(WRANGLER)) fail('Немає wrangler — спершу виконайте npm install.')
  console.log('Vault «Телефон»: налаштування Cloudflare\n')

  if (!capture(['whoami', '--json']).ok) {
    console.log('→ Вхід у Cloudflare (відкриється браузер)…')
    run(['login'], 'Вхід')
  }

  let id = databaseId()
  if (!id) {
    console.log(`→ Створюю базу D1 «${DB_NAME}»…`)
    run(['d1', 'create', DB_NAME], 'Створення бази')
    id = databaseId()
    if (!id) fail('Базу створено, але її не видно у списку — запустіть налаштування ще раз.')
  }
  writeConfig(id)
  ensureAssets()

  console.log('→ Застосовую схему бази…')
  run(['d1', 'migrations', 'apply', DB_NAME, '--remote', '--force', '-c', CONFIG], 'Схема бази')

  console.log('→ Публікую Worker…')
  const out = await tee(['deploy', '-c', CONFIG], 'Публікація')
  let url = /https:\/\/[a-z0-9.-]+\.workers\.dev/i.exec(out)?.[0] ?? (await askUrl())
  url = url.replace(/\/+$/, '')
  if (!/^https:\/\/[^/\s]+$/.test(url))
    fail('Адреса має бути на кшталт https://vault-phone.<ім’я>.workers.dev')

  if (deployOnly) {
    console.log(`\n✓ Оновлено: ${url}`)
    return
  }

  const owner = randomBytes(32).toString('base64url')
  console.log('→ Записую ключ власника в секрети Worker…')
  run(['secret', 'put', 'OWNER_KEY', '-c', CONFIG], 'Ключ власника', `${owner}\n`)

  const payload = { v: PROTOCOL, url, owner }
  const code = `${SETUP_PREFIX}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`
  console.log('\n✓ Готово.')
  console.log(`  Адреса: ${url}`)
  console.log('  Код для Vault (Налаштування › Телефон › «Код налаштування»):\n')
  console.log(code)
  console.log(
    '\nКод дає право записувати у ваше сховище: не пересилайте його й не зберігайте у файлах.' +
      '\nНовий запуск npm run phone:setup робить новий ключ — тоді вставте у Vault новий код.'
  )
}

await main()
