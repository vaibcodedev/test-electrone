import {
  AREA_TTL,
  CONNECTION_PROBLEMS,
  LEGACY_TARGETS,
  TARGETS,
  bridgeTarget,
  currentTarget,
  hostOf,
  isQaSite,
  isRestricted,
  getConnection,
  reloadForUpdate,
  setFieldError,
  suggestTarget,
  updateAction,
  urlParts,
  vaultFetch
} from './shared.js'
import { LANGUAGES, guessLanguage } from './code-language.js'
import { createConnect } from './connect.js'
import { getPairing } from './pairing.js'

const $ = (id) => document.getElementById(id)

/** MAX.title / MAX.note of the app: the popup stops here instead of the server cutting the text. */
const TITLE_MAX = 200
/** A library name is MAX.name on the server: longer would be cut silently. */
const NAME_MAX = 200
const TAG_MAX = 60
const TAGS_MAX = 20

/**
 * What each target asks for: labels, the text field, tag examples, the default screenshot mode.
 * `note: null` hides «Нотатка» (the text field is the note itself); `shot: null` hides the screenshot (code and
 * text need none); `bodyRequired` — the message when the text field is empty; `language` — the language picker.
 */
const FIELDS = {
  design: {
    title: 'Назва',
    note: 'Нотатка',
    notePh: 'Чим сподобалося, де знадобиться',
    tagsPh: 'лендінг, dashboard',
    shot: 'visible',
    shotRequired: true
  },
  bookmark: {
    title: 'Назва',
    note: 'Нотатка',
    notePh: 'Навіщо зберігаю, що подивитися',
    tagsPh: 'react, почитати',
    body: 'Цитата зі сторінки',
    bodyPh: 'Виділіть текст на сторінці до відкриття — він з’явиться тут',
    shot: 'visible'
  },
  library: {
    title: 'Пакет або назва',
    titleMax: NAME_MAX,
    note: 'Нотатка',
    notePh: 'Для чого знадобиться',
    tagsPh: 'стейт, форми',
    shot: 'none'
  },
  component: {
    title: 'Назва компонента',
    note: 'Опис',
    notePh: 'Що робить, де підглянув',
    tagsPh: 'кнопки, анімації',
    body: 'Код',
    bodyPh: 'Виділіть код на сторінці до відкриття або вставте сюди',
    code: true,
    shot: 'visible'
  },
  application: {
    title: 'Посада',
    note: 'Нотатка',
    notePh: 'Зарплата, контакти, враження',
    tagsPh: 'remote, react',
    body: 'Опис вакансії',
    bodyPh: 'Виділіть опис на сторінці до відкриття або вставте сюди',
    shot: 'none'
  },
  snippet: {
    title: 'Назва',
    note: 'Опис',
    notePh: 'Що робить, де знадобиться',
    tagsPh: 'react, хуки',
    body: 'Код',
    bodyPh: 'Виділіть код на сторінці до відкриття або вставте сюди',
    bodyRequired: 'Виділіть код на сторінці або вставте його сюди',
    code: true,
    language: true,
    shot: null
  },
  note: {
    title: 'Назва',
    note: null,
    tagsPh: 'ідеї, почитати',
    body: 'Текст',
    bodyPh: 'Виділіть текст на сторінці до відкриття або напишіть сюди',
    shot: null
  },
  problem: {
    title: 'Проблема',
    note: 'Чому так',
    notePh: 'Чому так сталося — можна дописати пізніше',
    tagsPh: 'vite, electron',
    body: 'Текст помилки',
    bodyPh: 'Виділіть повідомлення або стек помилки до відкриття або вставте сюди',
    code: true,
    shot: null
  }
}

/** Targets whose title is a code page's title: a GitHub file name, a question without its tag and site. */
const CODE_TITLES = new Set(['snippet', 'note', 'problem'])

const KINDS = [
  ['article', 'Стаття'],
  ['video', 'Відео'],
  ['course', 'Курс'],
  ['docs', 'Документація'],
  ['repo', 'Репо'],
  ['other', 'Інше']
]

const SHOT_MODES = [
  ['visible', 'Видима область'],
  ['area', 'Виділити область'],
  ['none', 'Без скриншота']
]

const RESTRICTED = 'Chrome не дає зробити скриншот цієї сторінки — збережіть без нього.'
const DESIGN_RESTRICTED =
  'Дизайн без скриншота не зберегти — виберіть інший тип, наприклад «Закладка».'
const CAPTURE_FAILED =
  'Не вдалося зробити скриншот. Спробуйте «Виділити область» або збережіть без скриншота.'
const AREA_FAILED = 'Не вдалося зняти область — спробуйте виділити ще раз.'
const SAVE_FAILED = 'Не вдалося зберегти. Спробуйте ще раз.'

/** The popup always sends `kind`; the server's copy is only a fallback for old versions. */
function guessKind(url) {
  const parts = urlParts(url)
  if (!parts) return 'article'
  const { host, path } = parts
  if (/youtube\.com|youtu\.be|vimeo\.com/.test(host)) return 'video'
  if (/github\.com/.test(host)) return 'repo'
  if (/udemy|coursera|egghead|frontendmasters/.test(host)) return 'course'
  if (/^(docs|developer)\./.test(host) || /^\/(docs|reference|api)(\/|$)/.test(path)) return 'docs'
  return 'article'
}

/** GitHub pages whose first segment is not an owner. */
const GITHUB_SERVICE = new Set(['orgs', 'features', 'settings', 'topics', 'marketplace'])

/**
 * npm `/package/<name>` → package name, GitHub `/<owner>/<repo>/…` → repo; '' for other pages.
 * Same rules as the server's parseLibraryPage: a repo subpage still names the repo.
 */
function packageNameFrom(url) {
  const parts = urlParts(url)
  if (!parts) return ''
  const { host, path } = parts
  if (host === 'npmjs.com' || host.endsWith('.npmjs.com')) {
    const npm = path.match(/^\/package\/((?:@[^/]+\/)?[^/]+)/)
    return npm ? decodeURIComponent(npm[1]) : ''
  }
  const gh = host === 'github.com' && path.match(/^\/([^/]+)\/([^/]+)/)
  return gh && !GITHUB_SERVICE.has(gh[1]) ? gh[2] : ''
}

/**
 * «Dashboard UI concept — Dribbble» → «Dashboard UI concept»: the tail goes only when it is the site's own
 * name (the link is saved anyway). Anything else after a dash may be part of the title and stays.
 */
function cleanTitle(title, url) {
  const site = urlParts(url)?.host.split('.').at(-2)
  const m = title.match(/\s+[-–—|·]\s+([^-–—|·]+)$/)
  return site && m && m[1].toLowerCase().replace(/\s+/g, '') === site
    ? title.slice(0, m.index)
    : title
}

/**
 * A code page's title, short enough to tell snippets apart:
 * GitHub file → «use-debounce.ts · owner/repo» (not «repo/src/…/use-debounce.ts at main · owner/repo · GitHub»);
 * Stack Overflow «javascript - How to debounce? - Stack Overflow» → «How to debounce?» (also other Stack Exchange sites);
 * GitHub issue → its title without «· Issue #N · owner/repo».
 */
function codeTitle(title, url) {
  const parts = urlParts(url)
  const file =
    parts?.host === 'github.com' &&
    parts.path.match(/^\/([^/]+)\/([^/]+)\/(?:blob|blame)\/.+\/([^/]+)$/)
  if (file) {
    try {
      return `${decodeURIComponent(file[3])} · ${file[1]}/${file[2]}`
    } catch {
      /* a broken %-escape: the page title below */
    }
  }
  const clean = cleanTitle(title, url)
  // «Error: X · Issue #12 · owner/repo» → «Error: X»: the issue number and the repo are in the saved link.
  if (
    parts?.host === 'github.com' &&
    /^\/[^/]+\/[^/]+\/(issues|pull|discussions)\/\d+/.test(parts.path)
  )
    return clean.replace(/\s+·\s+(Issue|Pull Request|Discussion)\s+#\d+\s+·\s+[^·]+$/, '') || clean
  if (!parts || !isQaSite(parts.host)) return clean
  return clean.replace(/\s+-\s+[^-]*Stack Exchange$/, '').replace(/^[\w.#+-]+\s+-\s+(?=\S)/, '')
}

/** «Middle Frontend Developer at Acme» → position and company; null without « at ». */
function vacancyParts(title) {
  const m = title.match(/^(.+?)\s+at\s+(.+)$/i)
  return m ? { position: m[1], company: m[2] } : null
}

const state = {
  tab: null,
  target: 'bookmark',
  kind: 'article',
  /** Snippet language: guessed from the code until the user picks one. */
  language: 'text',
  languageTouched: false,
  /** A type picked by hand (kept in the draft) is not replaced by the selection's hint. */
  targetTouched: false,
  /** Targets the running Vault accepts (/ping); null until it answers. */
  serverTargets: null,
  mode: 'visible',
  modeTouched: false,
  /** «Видима область» and «Виділити область» are different pictures: switching the mode must not swap them. */
  shots: { visible: null, area: null },
  /** What #error says about the screenshot ('' | 'restricted' | 'capture' | 'area' | 'required'): renderFields() recomputes it. */
  shotError: '',
  /** In-flight captureVisible(): init, type switches and save share one call (Chrome allows ~2 per second). */
  capturing: null,
  /** A failed capture is retried only by an explicit «Видима область». */
  captureFailed: false,
  saving: false,
  /** { type, id } of the record just saved; the form is closed while it is set. */
  saved: null,
  draftTimer: 0
}

/* ───────── draft ───────── */

const draftKey = () => `draft:${state.tab.id}`
const areaKey = () => `area:${state.tab.id}`
const areaErrorKey = () => `area-error:${state.tab.id}`

/** The popup closes on any click outside it: whatever was typed is kept per tab until it is saved. */
async function saveDraft() {
  if (!state.tab?.url || state.saving || state.saved) return
  await chrome.storage.session.set({
    [draftKey()]: {
      url: state.tab.url,
      target: state.target,
      targetTouched: state.targetTouched,
      title: $('title').value,
      note: $('note').value,
      tags: $('tags').value,
      selection: $('body').value,
      company: $('company').value,
      solution: $('solution').value,
      language: state.language,
      languageTouched: state.languageTouched,
      kind: state.kind,
      mode: state.mode,
      modeTouched: state.modeTouched
    }
  })
}

function scheduleDraft() {
  clearTimeout(state.draftTimer)
  state.draftTimer = setTimeout(() => void saveDraft(), 300)
}

/* ───────── status and errors ───────── */

const OPEN_SETTINGS = ['Відкрити налаштування', () => chrome.runtime.openOptionsPage()]
const RETRY = ['Перевірити знову', () => void ping()]
/** The fix for each connection problem: a key problem is solved in the settings, a missing Vault by checking again. */
const STATUS_ACTIONS = {
  nokey: OPEN_SETTINGS,
  unauthorized: OPEN_SETTINGS,
  offline: RETRY,
  timeout: RETRY
}

function setStatus(kind, text, problem) {
  $('status').dataset.state = kind
  $('status-text').textContent = text
  const action = kind === 'bad' ? STATUS_ACTIONS[problem] : null
  const button = $('status-action')
  button.hidden = !action
  if (action) {
    button.textContent = action[0]
    button.onclick = action[1]
  }
}

/** «Під’єднати до Vault» and the update screen: instead of the form while there is no working key. */
const connect = createConnect({
  // Back to the form after «Під’єднано»: the status plate still says «Перевіряю…» from before the key.
  onContinue: () => {
    focusTitle()
    void ping()
  },
  onRetry: () => void ping()
})

/**
 * A connection problem the pairing screen solves (no key, a key Vault no longer takes, no Vault at all
 * without a key); true when that screen is shown. Other problems stay in the status plate over the form.
 */
async function showConnectProblem(res) {
  // The person is pairing or reading its answer: a ping must not swap the screen under them.
  if (connect.sticky) return true
  if (res.status === 'nokey' || res.status === 'unauthorized') {
    if (res.pairing) connect.show(res.status === 'nokey' ? 'ready' : 'rekey')
    // A Vault before 0.3 cannot pair: without a key there is only the manual way.
    else if (res.status === 'nokey') connect.show('unsupported')
    else return false
    return true
  }
  const { port, key } = await getConnection()
  if ((res.status === 'offline' || res.status === 'timeout') && !key) {
    connect.show('offline', { port })
    return true
  }
  return false
}

/**
 * Vault's folder has a newer extension: reload into it (drafts survive, see reloadForUpdate) — once per
 * version. Already reloaded and still older: Chrome loads another folder, a hint says how to fix it.
 */
async function checkUpdate(vaultVersion) {
  const { reloadedFor } = await chrome.storage.local.get('reloadedFor')
  const action = updateAction(vaultVersion, chrome.runtime.getManifest().version, reloadedFor)
  const hint = $('update-hint')
  hint.hidden = action !== 'stale'
  hint.textContent =
    action === 'stale'
      ? `У Vault новіша версія розширення (${vaultVersion}), але Chrome завантажує його з іншої папки. Встановіть заново: Vault → Налаштування → «Встановити розширення».`
      : ''
  if (action !== 'reload') return false
  clearTimeout(state.draftTimer)
  await saveDraft()
  connect.show('update', { version: vaultVersion })
  // A moment to read why the popup is about to close.
  setTimeout(() => void reloadForUpdate(vaultVersion), 1200)
  return true
}

async function ping() {
  const retry = document.activeElement === $('status-action')
  setStatus('pending', 'Перевіряю…')
  const res = await vaultFetch('/ping')
  if (res.ok && (await checkUpdate(res.extension))) return
  // A bridge from before extension 0.2 does not list its targets: it knows the first five only.
  if (res.ok) state.serverTargets = Array.isArray(res.targets) ? res.targets : LEGACY_TARGETS
  if (res.ok) {
    setStatus('ok', 'Vault підключено')
    // Connected (a key pasted in the settings, pairing done elsewhere): back to the form, unless «Під’єднано» is on.
    if (connect.state && connect.state !== 'approved') connect.hide()
  } else if (!(await showConnectProblem(res))) setStatus('bad', res.error, res.status)
  // «Оновіть Vault» for a new type appears (or goes) once the bridge has said what it knows.
  if (res.ok && state.tab?.url) renderFields()
  // After a successful check the button is gone: keep the keyboard in the form, not on <body>.
  if (retry && !connect.state) {
    if (!$('status-action').hidden) $('status-action').focus()
    else focusTitle()
  }
}

/** `shotError` marks a screenshot problem: the next renderFields() drops it if it no longer applies. */
function setError(text, shotError = '') {
  state.shotError = text ? shotError : ''
  $('error').textContent = text || ''
}

/**
 * Server messages start with the field label («Назва: …», older servers «Запис 4 → Мітки: …»): show them
 * under that field without repeating the label it already has.
 */
const ERROR_FIELDS = {
  Назва: 'title',
  Мітки: 'tags',
  Мітка: 'tags',
  Код: 'body',
  Рішення: 'solution'
}

function showSaveError(text) {
  const m = text.match(/^(?:Запис \d+ → )?(Назва|Мітк[аи]|Код|Рішення)\s*:\s*(.+)$/s)
  if (!m) return setError(text)
  const id = ERROR_FIELDS[m[1]]
  setFieldError(id, m[2][0].toUpperCase() + m[2].slice(1))
  $(id).focus()
}

/* ───────── single-choice groups ───────── */

/**
 * A row of buttons with one value (role=radiogroup): one Tab stop, arrows/Home/End move and select.
 * `manual` values are only focused by arrows and act on Enter/Space/click («Виділити область» closes the popup).
 * `columns` — a grid of that many columns: Up/Down move by a row, Left/Right by one.
 * Returns `sync(value)` that marks the chosen button.
 */
function radioGroup(box, items, onChange, manual = [], columns = 1) {
  box.setAttribute('role', 'radiogroup')
  const buttons = items.map(([value, label]) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('role', 'radio')
    b.dataset.value = value
    b.textContent = label
    b.addEventListener('click', () => onChange(value))
    return b
  })
  box.replaceChildren(...buttons)
  box.addEventListener('keydown', (e) => {
    // Arrows skip hidden and unavailable choices (the focused one may still be left).
    const shown = buttons.filter(
      (b) =>
        !b.hidden && (b === document.activeElement || b.getAttribute('aria-disabled') !== 'true')
    )
    const i = shown.indexOf(document.activeElement)
    const step = { ArrowRight: 1, ArrowDown: columns, ArrowLeft: -1, ArrowUp: -columns }[e.key]
    const next = step
      ? shown[(i + step + shown.length) % shown.length]
      : e.key === 'Home'
        ? shown[0]
        : e.key === 'End'
          ? shown.at(-1)
          : null
    if (i < 0 || !next) return
    e.preventDefault()
    next.focus()
    if (!manual.includes(next.dataset.value)) onChange(next.dataset.value)
  })
  return (value) => {
    for (const b of buttons) {
      const on = b.dataset.value === value
      b.setAttribute('aria-checked', String(on))
      b.tabIndex = on ? 0 : -1
    }
  }
}

function selectTarget(id) {
  // The title follows the type while it is untouched (library → package name).
  if ($('title').value === defaultTitle(state.target)) $('title').value = defaultTitle(id)
  state.target = id
  // A length error belongs to the type it was shown for; «Код» is required only by «Сніпет».
  if ($('title').value.trim().length <= titleMax()) setFieldError('title', '')
  setFieldError('body', '')
  updateCount()
  renderFields()
  scheduleDraft()
}

/** Eight targets: a grid of two rows by four (see TARGETS). */
const syncTarget = radioGroup(
  $('targets'),
  TARGETS.map((t) => [t.id, t.label]),
  (id) => {
    state.targetTouched = true
    selectTarget(id)
  },
  [],
  4
)
const syncKind = radioGroup($('kinds'), KINDS, (id) => {
  state.kind = id
  syncKind(id)
  scheduleDraft()
})
const syncMode = radioGroup($('shot-mode'), SHOT_MODES, (mode) => selectMode(mode), ['area'])

/* ───────── UI ───────── */

const pageTitle = () => cleanTitle(state.tab.title || '', state.tab.url)

function defaultTitle(target) {
  // A library name is capped at NAME_MAX: a long docs title must not arrive already over the limit.
  if (target === 'library')
    return (packageNameFrom(state.tab.url) || pageTitle()).slice(0, NAME_MAX).trimEnd()
  if (target === 'application') return vacancyParts(pageTitle())?.position ?? pageTitle()
  if (CODE_TITLES.has(target)) return codeTitle(state.tab.title || '', state.tab.url)
  return pageTitle()
}

const titleMax = () => FIELDS[state.target].titleMax ?? TITLE_MAX

function updateCount() {
  const n = $('title').value.length
  const max = titleMax()
  const count = $('title-count')
  count.textContent = n >= max * 0.8 ? `${n} / ${max}` : ''
  count.toggleAttribute('data-full', n >= max)
}

/** Caret at the start: a long title shows its beginning, not the tail. */
function focusTitle() {
  const title = $('title')
  title.focus()
  title.setSelectionRange(0, 0)
  title.scrollTop = 0
}

async function renderRecentTags() {
  const { recentTags = [] } = await chrome.storage.local.get('recentTags')
  const chips = recentTags.map((tag) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'chip'
    b.textContent = tag
    b.setAttribute('aria-label', `Додати мітку ${tag}`)
    b.addEventListener('click', () => {
      const current = parseTags($('tags').value)
      if (!current.includes(tag)) $('tags').value = [...current, tag].join(', ')
      setFieldError('tags', '')
      scheduleDraft()
    })
    return b
  })
  $('recent-tags').replaceChildren(...chips)
}

const currentShot = () => (state.mode === 'none' ? null : state.shots[state.mode])
const restrictedText = () => (FIELDS[state.target].shotRequired ? DESIGN_RESTRICTED : RESTRICTED)

function renderMode() {
  syncMode(state.mode)
  const preview = $('preview')
  const shot = FIELDS[state.target].shot === null ? null : currentShot()
  if (shot) {
    $('preview-img').src = shot
    preview.style.display = 'block'
  } else {
    preview.style.display = 'none'
  }
}

/** Labels, extra fields and the screenshot default follow the chosen type. */
function renderFields() {
  const f = FIELDS[state.target]
  const restricted = isRestricted(state.tab.url)
  if (state.shotError) setError('')
  syncTarget(state.target)
  for (const el of document.querySelectorAll('.field'))
    el.classList.toggle('on', el.dataset.for.split(' ').includes(state.target))
  $('title-label').textContent = f.title
  $('title').maxLength = titleMax()
  $('note-row').hidden = f.note === null
  if (f.note) {
    $('note-label').textContent = f.note
    $('note').placeholder = f.notePh
  }
  $('tags').placeholder = f.tagsPh
  if (f.body) {
    $('body-label').textContent = f.body
    // A service page gives no selection: only pasting is left.
    $('body').placeholder = restricted ? 'Вставте текст сюди' : f.bodyPh
    $('body').classList.toggle('code', !!f.code)
  }
  $('language-row').hidden = !f.language
  if (f.language) renderLanguage()
  const unsupported = unsupportedText()
  if (unsupported) setError(unsupported, 'target')
  syncKind(state.kind)
  // Code and text go without a picture: the mode is kept for the type switched back to.
  $('shot-row').hidden = f.shot === null
  if (f.shot === null) return renderMode()
  const shotMode = $('shot-mode')
  // Design needs a picture: no «Без скриншота» there.
  shotMode.querySelector('[data-value="none"]').hidden = !!f.shotRequired
  for (const value of ['visible', 'area']) {
    const button = shotMode.querySelector(`[data-value="${value}"]`)
    if (restricted) button.setAttribute('aria-disabled', 'true')
    else button.removeAttribute('aria-disabled')
  }
  $('shot-hint').hidden = !restricted
  // A hidden node referenced directly is still read: the hint is linked only while it is shown.
  if (restricted) shotMode.setAttribute('aria-describedby', 'shot-hint')
  else shotMode.removeAttribute('aria-describedby')
  if (!state.modeTouched || (f.shotRequired && state.mode === 'none')) state.mode = f.shot
  if (restricted && state.mode !== 'none') {
    // Service pages can't be captured: no point trying (and failing) on every switch.
    if (f.shotRequired) setError(DESIGN_RESTRICTED, 'restricted')
    else state.mode = 'none'
  }
  if (state.mode === 'visible') {
    if (state.captureFailed) setError(CAPTURE_FAILED, 'capture')
    else void ensureScreenshot()
  }
  renderMode()
}

/** «Оновіть Vault» for a type the running bridge does not know yet; '' when it does (or has not answered). */
function unsupportedText() {
  if (
    !state.serverTargets ||
    state.serverTargets.includes(bridgeTarget(state.target, state.serverTargets))
  )
    return ''
  const label = TARGETS.find((t) => t.id === state.target)?.label ?? state.target
  return `Ця версія Vault ще не зберігає «${label}». Оновіть Vault (Налаштування → Оновлення) або виберіть інший тип.`
}

/** The language picker: the chosen value and whether it was guessed. */
function renderLanguage() {
  $('language').value = state.language
  const guessed = !state.languageTouched && $('body').value.trim()
  $('language-hint').textContent = guessed
    ? state.language === 'text'
      ? 'Мову не визначено'
      : 'Визначено автоматично'
    : ''
}

/** Re-guesses the language from «Код» until the user picks one. */
function guessFromBody() {
  if (state.languageTouched) return
  state.language = guessLanguage($('body').value) ?? 'text'
  if (FIELDS[state.target].language) renderLanguage()
}

function selectMode(mode) {
  setError('')
  if (mode !== 'none' && isRestricted(state.tab.url))
    return setError(restrictedText(), 'restricted')
  state.modeTouched = true
  if (mode === 'area') return void startAreaSelection()
  state.mode = mode
  if (mode === 'visible') {
    state.captureFailed = false
    void ensureScreenshot()
  }
  renderMode()
  scheduleDraft()
}

function parseTags(value) {
  return [
    ...new Set(
      value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  ]
}

function tagsError(tags) {
  const long = tags.find((t) => t.length > TAG_MAX)
  if (long) return `Мітка «${long.slice(0, 20)}…» довша за ${TAG_MAX} символів`
  if (tags.length > TAGS_MAX) return `Не більше ${TAGS_MAX} міток`
  return ''
}

/* ───────── page data ───────── */

function ensureScreenshot() {
  if (state.shots.visible || state.captureFailed || isRestricted(state.tab.url))
    return Promise.resolve()
  state.capturing ??= captureVisible().finally(() => {
    state.capturing = null
  })
  return state.capturing
}

async function captureVisible() {
  try {
    state.shots.visible = await chrome.tabs.captureVisibleTab(state.tab.windowId, {
      format: 'png'
    })
  } catch (e) {
    console.error('[vault screenshot]', e)
    state.captureFailed = true
    if (state.mode === 'visible') setError(CAPTURE_FAILED, 'capture')
  }
  renderMode()
}

async function readSelection() {
  if (isRestricted(state.tab.url)) return ''
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: state.tab.id },
      // GitHub's file view selects inside a hidden <textarea>: getSelection() does not see that text.
      func: () => {
        const el = document.activeElement
        if (el instanceof HTMLTextAreaElement && el.selectionEnd > el.selectionStart)
          return el.value.slice(el.selectionStart, el.selectionEnd)
        return String(window.getSelection?.() ?? '')
      }
    })
    return typeof res?.result === 'string' ? res.result.slice(0, 200_000) : ''
  } catch {
    return ''
  }
}

/**
 * What the page says about itself (og:description, og:site_name, og:image) for a bookmark: Vault fills the tile
 * with it even when it can't read the site itself. Text only — nothing from the page runs here.
 */
async function readPageMeta() {
  const none = { pageDescription: '', siteName: '', pageImage: '' }
  if (isRestricted(state.tab.url)) return none
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: state.tab.id },
      func: () => {
        const meta = (...keys) => {
          for (const key of keys) {
            const el = document.querySelector(`meta[property="${key}"], meta[name="${key}"]`)
            const value = el?.getAttribute('content')?.trim()
            if (value) return value
          }
          return ''
        }
        let image = meta('og:image:secure_url', 'og:image', 'twitter:image')
        try {
          image = image ? new URL(image, document.baseURI).href : ''
        } catch {
          image = ''
        }
        return {
          pageDescription: meta('og:description', 'twitter:description', 'description'),
          siteName: meta('og:site_name', 'application-name'),
          pageImage: /^https?:/i.test(image) ? image : ''
        }
      }
    })
    const r = res?.result
    if (!r || typeof r !== 'object') return none
    const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')
    return {
      pageDescription: text(r.pageDescription, 10_000),
      siteName: text(r.siteName, 500),
      pageImage: text(r.pageImage, 2048)
    }
  } catch {
    return none
  }
}

async function startAreaSelection() {
  clearTimeout(state.draftTimer)
  await saveDraft()
  try {
    await chrome.scripting.executeScript({ target: { tabId: state.tab.id }, files: ['select.js'] })
    window.close() // the overlay needs the page; the popup reopens when the area is captured
  } catch (e) {
    console.error('[vault area]', e)
    setError('Не вдалося почати виділення. Скористайтеся «Видима область».')
  }
}

/* ───────── save ───────── */

async function save() {
  if (state.saving || state.saved || !state.tab?.url) return
  setError('')
  const tags = parseTags($('tags').value)
  const tagProblem = tagsError(tags)
  if (tagProblem) {
    setFieldError('tags', tagProblem)
    $('tags').focus()
    return
  }
  const unsupported = unsupportedText()
  if (unsupported) return setError(unsupported, 'target')
  const required = FIELDS[state.target].bodyRequired
  if (required && !$('body').value.trim()) {
    setFieldError('body', required)
    $('body').focus()
    return
  }
  // maxLength stops typing only: a title typed under another type may already be longer than this one allows.
  const max = titleMax()
  if ($('title').value.trim().length > max) {
    setFieldError('title', `Не більше ${max} символів — скоротіть назву`)
    $('title').focus()
    return
  }
  // Written now so that a popup closed mid-request still has the input if the save fails.
  clearTimeout(state.draftTimer)
  await saveDraft()
  state.saving = true
  $('save').disabled = true
  $('save').textContent = 'Зберігаю…'
  const res = await send(tags)
  state.saving = false
  $('save').disabled = false
  $('save').textContent = 'Зберегти у Vault'
  if (!res.ok) {
    if (CONNECTION_PROBLEMS.includes(res.status)) {
      // The key stopped working (Vault said «Відключити»): pair again; the draft is already saved.
      if (await showConnectProblem(res)) return
      setStatus('bad', res.error, res.status)
      $('status').scrollIntoView({ block: 'nearest' })
    } else if (res.shotError) setError(res.error, res.shotError)
    else showSaveError(res.error)
    return
  }
  state.saved = { type: res.type, id: res.id }
  setStatus('ok', 'Vault підключено')
  showDone(res)
}

async function send(tags) {
  const f = FIELDS[state.target]
  if (f.shot !== null && state.mode === 'visible') await ensureScreenshot()
  const screenshot = f.shot === null ? null : currentShot()
  if (FIELDS[state.target].shotRequired && !screenshot) {
    const error = isRestricted(state.tab.url)
      ? DESIGN_RESTRICTED
      : 'Для дизайну потрібен скриншот — виберіть «Видима область» або «Виділити область».'
    // A screenshot problem, not a server one: switching to a type without a picture clears it.
    return { ok: false, status: 'error', error, shotError: 'required' }
  }
  const body = {
    // A Vault before beta.111 knows «Проблема» by its older name.
    target: bridgeTarget(state.target, state.serverTargets),
    url: state.tab.url,
    title: $('title').value.trim(),
    tags,
    screenshot,
    // «Нотатка» has no comment field: whatever a draft of another type left there stays out.
    note: f.note === null ? '' : $('note').value.trim(),
    selection: f.body ? $('body').value : '',
    company: state.target === 'application' ? $('company').value.trim() : '',
    kind: state.target === 'bookmark' ? state.kind : undefined,
    // Fields an older Vault does not know are dropped by it: they go only with the types that use them.
    language: f.language ? state.language : undefined,
    solution: state.target === 'problem' ? $('solution').value.trim() : undefined,
    // An older Vault drops these; a newer one shows them on the tile until it reads the site itself.
    ...(state.target === 'bookmark' ? await readPageMeta() : {})
  }
  try {
    // The service worker sends it and clears the draft: the popup may close before the answer.
    return (
      (await chrome.runtime.sendMessage({ type: 'vault-capture', tabId: state.tab.id, body })) ?? {
        ok: false,
        error: SAVE_FAILED
      }
    )
  } catch (e) {
    console.error('[vault capture]', e)
    return { ok: false, error: SAVE_FAILED }
  }
}

function showDone(res) {
  const title = res.title || $('title').value
  $('form').style.display = 'none'
  $('done').style.display = 'flex'
  $('done-title').textContent = title
  $('done-title').title = title
  // A partial success (no picture) must not read as a full one under the same check mark.
  if (res.warning) $('done').dataset.state = 'warn'
  else delete $('done').dataset.state
  $('done-type').textContent =
    res.warning || (res.section ? `Збережено в розділі «${res.section}»` : 'Збережено у Vault')
  $('done-error').textContent = ''
  $('open-record').hidden = !res.id
  $('close').focus()
}

/* ───────── init ───────── */

async function init() {
  // A pairing in progress or its answer comes first: the worker keeps it while the popup was closed.
  const pairing = await getPairing()
  if (connect.applyPairing(pairing) && pairing.state === 'waiting')
    chrome.runtime.sendMessage({ type: 'vault-pair-watch' }).catch(() => {})
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  state.tab = tab
  if (!tab?.url) {
    setError('Не вдалося прочитати поточну вкладку')
    return
  }

  const stored = await chrome.storage.session.get([draftKey(), areaKey(), areaErrorKey()])
  const draft = stored[draftKey()]?.url === tab.url ? stored[draftKey()] : null
  const storedArea = stored[areaKey()]
  const areaFailed = stored[areaErrorKey()]?.url === tab.url
  // After a failed selection an older picture must not stand in for the new one.
  const area =
    !areaFailed && storedArea?.url === tab.url && Date.now() - (storedArea.at ?? 0) < AREA_TTL
      ? storedArea
      : null
  const { targets = {} } = await chrome.storage.local.get('targets')

  // The site's last type and an untouched draft only preset the type: code still turns it into «Сніпет».
  const remembered = currentTarget(draft?.target || targets[hostOf(tab.url)])
  state.target = remembered || suggestTarget(tab.url)
  state.targetTouched = !!draft?.targetTouched
  $('title').value = draft?.title ?? defaultTitle(state.target)
  $('note').value = draft?.note ?? ''
  $('tags').value = draft?.tags ?? ''
  $('body').value = draft?.selection || ''
  $('solution').value = draft?.solution ?? ''
  state.languageTouched = !!draft?.languageTouched
  if (state.languageTouched) state.language = draft.language
  else guessFromBody()
  // Guessed only without a draft: a company the user cleared stays cleared.
  $('company').value = draft ? (draft.company ?? '') : (vacancyParts(pageTitle())?.company ?? '')
  state.kind = draft?.kind ?? guessKind(tab.url)
  // After the area capture the mode stays «area»; otherwise the draft or the type decides.
  state.modeTouched = !!draft?.modeTouched || !!area
  if (area) {
    state.mode = 'area'
    state.shots.area = area.dataUrl
  } else if (draft?.mode === 'none' || draft?.mode === 'visible') state.mode = draft.mode

  if (storedArea || areaFailed) {
    if (!area || areaFailed) await chrome.storage.session.remove([areaKey(), areaErrorKey()])
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' })
  }

  updateCount()
  renderFields()
  if (areaFailed) setError(AREA_FAILED, 'area')
  focusTitle()
  void renderRecentTags()

  const [selection] = await Promise.all([draft?.selection ? '' : readSelection(), ping()])
  if (!selection || $('body').value || document.activeElement === $('body')) return
  $('body').value = selection
  guessFromBody()
  // Code selected on GitHub or Stack Overflow → «Сніпет», unless the type was picked by hand.
  // Without code the site's remembered type stays; an older Vault that cannot save the hint keeps the form usable.
  const hint = suggestTarget(tab.url, selection)
  if (
    !state.targetTouched &&
    hint !== state.target &&
    (hint === 'snippet' || !remembered) &&
    (!state.serverTargets || state.serverTargets.includes(hint))
  )
    selectTarget(hint)
}

$('form').addEventListener('input', (e) => {
  const id = e.target?.id
  // «Назва» wraps like a textarea but stays one line: a pasted line break becomes a space.
  if (id === 'title' && /[\r\n]/.test(e.target.value))
    e.target.value = e.target.value.replace(/\r?\n/g, ' ')
  if (id === 'title') updateCount()
  if (id === 'title' || id === 'tags' || id === 'body' || id === 'solution') setFieldError(id, '')
  if (id === 'body') guessFromBody()
  scheduleDraft()
})
$('language').replaceChildren(
  ...LANGUAGES.map(([value, label]) => {
    const option = document.createElement('option')
    option.value = value
    option.textContent = label
    return option
  })
)
$('language').addEventListener('change', () => {
  state.language = $('language').value
  state.languageTouched = true
  renderLanguage()
  scheduleDraft()
})
window.addEventListener('pagehide', () => void saveDraft())
$('save').addEventListener('click', () => void save())
$('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage())
$('close').addEventListener('click', () => window.close())
$('open-record').addEventListener('click', async () => {
  const button = $('open-record')
  if (button.disabled) return
  button.disabled = true
  $('done-error').textContent = ''
  const res = await vaultFetch('/open', {
    method: 'POST',
    body: state.saved,
    fallback: 'Не вдалося відкрити запис у Vault.'
  })
  button.disabled = false
  if (res.ok) window.close()
  else $('done-error').textContent = res.error
})
$('back').addEventListener('click', () => {
  state.saved = null
  delete $('done').dataset.state
  $('done-error').textContent = ''
  $('done').style.display = 'none'
  $('form').style.display = ''
  $('note').value = ''
  $('body').value = ''
  $('solution').value = ''
  state.languageTouched = false
  guessFromBody()
  setFieldError('title', '')
  setFieldError('tags', '')
  setFieldError('body', '')
  setFieldError('solution', '')
  focusTitle()
})
document.addEventListener('keydown', (e) => {
  // Enter in a one-line field («Назва» included) or Ctrl+Enter anywhere saves; only from the form.
  if (e.key !== 'Enter' || e.isComposing || state.saved) return
  if (e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement || e.target.id === 'title') {
    e.preventDefault()
    void save()
  }
})

init().catch((e) => {
  console.error('[vault popup]', e)
  setError('Не вдалося відкрити форму. Закрийте й відкрийте розширення ще раз.')
})
