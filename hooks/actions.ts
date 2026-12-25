import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Choice, Found, Look, Marks, Mode, Seed, View } from '../types'
import { solid } from './color'
import { COLLECTION } from './collection'
import { colorsOf, colorsOfPair, fit, lookFrom } from './look'
import { isVsCodeTheme, parseLoose, seedFrom } from './vscode'

export const NORMAL = 'normal'
export const START: Choice = { one: NORMAL, light: 'github-light', dark: 'github-dark', isPaired: false }
export const FIRST: View = { find: '', isAdding: false, found: null, busy: '', error: '', errorAt: '', menu: '', isSure: false, isHiddenOpen: false, draftId: 0 }
const choice = atom({ plugin: 'swatchbook', key: 'choice' } as const, START, { shape: 'choice-1' })
const mine = atom({ plugin: 'swatchbook', key: 'mine' } as const, [], { shape: 'mine-1' })
export const NO_MARKS: Marks = { favorites: [], hidden: [] }
const marks = atom({ plugin: 'swatchbook', key: 'marks' } as const, NO_MARKS, { shape: 'marks-1' })
const view = atom({ plugin: 'swatchbook', key: 'view' } as const, FIRST, { shape: 'view-1' })

const MOST_MINE = 200
const MOST_FOUND = 120
const say = (e: unknown) => (e instanceof Error ? e.message : String(e))
export async function set($: EngineInterface, part: Partial<View>) {
  await update($, view, v => ({ ...v, ...part }))
}
async function fail($: EngineInterface, errorAt: string, error: string) {
  await set($, { error, errorAt, busy: '' })
}

const find = (own: Look[], id: string) => own.find(l => l.id === id) ?? COLLECTION.find(l => l.id === id)

async function paint($: EngineInterface, c: Choice, own: Look[]) {
  const [light, dark, one] = [find(own, c.light), find(own, c.dark), find(own, c.one)]
  if (c.isPaired && light && dark) await $.theme.set({ colors: colorsOfPair(light, dark).theme })
  else if (one) await $.theme.set({ colors: colorsOf(one).theme })
  else await $.theme.clear()
}

/** What was saved, with any theme that has gone since put back to the default. */
async function kept($: EngineInterface) {
  const [stored, saved, starred] = [await $.store.get('mine'), await $.store.get('choice'), await $.store.get('marks')]
  const own = (Array.isArray(stored) ? stored : []).map(l => lookFrom(l)).filter((l): l is Look => l !== undefined && l.id !== '')
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Choice, unknown>>
  const known = (id: unknown, mode?: Mode) => {
    const l = typeof id === 'string' ? find(own, id) : undefined
    return l && (!mode || l.mode === mode) ? l.id : undefined
  }
  const c: Choice = { one: known(s.one) ?? NORMAL, light: known(s.light, 'light') ?? START.light, dark: known(s.dark, 'dark') ?? START.dark, isPaired: s.isPaired === true }
  const m = starred as Partial<Record<keyof Marks, unknown>> | undefined
  const ids = (list: unknown) => (Array.isArray(list) ? [...new Set(list.filter((id): id is string => known(id) !== undefined))] : [])
  return { own, c, m: { favorites: ids(m?.favorites), hidden: ids(m?.hidden).filter(id => !own.some(l => l.id === id)) } }
}

export async function restore($: EngineInterface) {
  const { own, c, m } = await kept($)
  await update($, marks, () => m)
  await update($, mine, () => own)
  await update($, choice, () => c)
  if (!c.isPaired && c.one === NORMAL) return
  try {
    await paint($, c, own)
  } catch (e) {
    $.ui.log(say(e))
  }
}

// Changes being made in this session, so that `follow` doesn't put back what was there before them.
let changes = 0
let changing = 0
async function change<T>(work: () => Promise<T>) {
  changes++
  changing++
  try {
    return await work()
  } finally {
    changing--
  }
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
let isFollowing = false
/** Takes over what another session saved. The app paints each session by itself, and tells the others nothing. */
export async function follow($: EngineInterface) {
  if (isFollowing || changing) return
  isFollowing = true
  try {
    const before = changes
    const { own, c, m } = await kept($)
    const [ownNow, now, marksNow] = [await read($, mine), await read($, choice), await read($, marks)]
    if (changes !== before) return
    if (!isSame(m, marksNow)) await update($, marks, () => m)
    if (!isSame(own, ownNow)) await update($, mine, () => own)
    if (isSame(c, now)) return
    await update($, choice, () => c)
    await paint($, c, own)
  } catch (e) {
    $.ui.log(say(e))
  } finally {
    isFollowing = false
  }
}

async function use($: EngineInterface, at: string, next: Choice) {
  try {
    await paint($, next, await read($, mine))
    await $.store.set('choice', next)
    await update($, choice, () => next)
    await set($, { error: '', errorAt: '' })
    return true
  } catch (e) {
    await fail($, at, `Couldn’t use this theme. ${say(e)}`)
    return false
  }
}

export async function pick($: EngineInterface, id: string) {
  return change(async () => {
    const c = await read($, choice)
    const look = find(await read($, mine), id)
    // The default already follows light and dark by itself, so it ends the pair.
    if (!look) return use($, id, { ...c, one: NORMAL, isPaired: false })
    return use($, id, { ...c, one: id, [look.mode]: id })
  })
}

/** Goes between one theme and a pair. A pair starts from the theme in use and the one that belongs with it. */
export async function togglePair($: EngineInterface) {
  return change(async () => {
    const c = await read($, choice)
    const own = await read($, mine)
    if (c.isPaired) return use($, 'pair', { ...c, isPaired: false })
    const look = find(own, c.one)
    const other = look?.pair ? find(own, look.pair) : undefined
    return use($, 'pair', { ...c, ...(look ? { [look.mode]: look.id } : {}), ...(other ? { [other.mode]: other.id } : {}), isPaired: true })
  })
}

// ---- Favorites and hidden themes

async function mark($: EngineInterface, id: string, next: Marks) {
  try {
    await $.store.set('marks', next)
    await update($, marks, () => next)
    await set($, { menu: '', isSure: false, error: '', errorAt: '' })
  } catch (e) {
    await fail($, id, `Couldn’t save that. ${say(e)}`)
  }
}

export async function toggleFavorite($: EngineInterface, id: string) {
  return change(async () => {
    const m = await read($, marks)
    // A star brings a hidden theme back.
    await mark($, id, m.favorites.includes(id)
      ? { ...m, favorites: m.favorites.filter(x => x !== id) }
      : { favorites: [id, ...m.favorites], hidden: m.hidden.filter(x => x !== id) })
  })
}

export async function toggleHidden($: EngineInterface, id: string) {
  return change(async () => {
    const m = await read($, marks)
    await mark($, id, m.hidden.includes(id)
      ? { ...m, hidden: m.hidden.filter(x => x !== id) }
      : { favorites: m.favorites.filter(x => x !== id), hidden: [...m.hidden, id] })
  })
}

// ---- Adding themes

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'theme'

/** Saves a theme to the person's own and puts it to use. */
export async function keep($: EngineInterface, look: Look) {
  return change(async () => {
    const own = await read($, mine)
    if (own.length >= MOST_MINE) return fail($, 'add', `You have ${MOST_MINE} themes of your own. Delete one to make room.`)
    let id = `my-${slug(look.name)}`
    for (let n = 2; own.some(l => l.id === id); n++) id = `my-${slug(look.name)}-${n}`
    const kept = { ...look, id, note: look.note || 'Added by you' }
    const next = [kept, ...own]
    try {
      await $.store.set('mine', next)
    } catch (e) {
      return fail($, 'add', `Couldn’t save the theme. ${say(e)}`)
    }
    await update($, mine, () => next)
    await update($, view, v => ({ ...v, busy: '' as const, isAdding: false, found: null, find: '', draftId: v.draftId + 1 }))
    if (await pick($, id)) $.ui.toast(`Added ${look.name}`)
  })
}

/** Adds a theme found in an editor. */
export async function keepFound($: EngineInterface, f: Found) {
  await keep($, fit(f.seed, f.look.id))
}

export async function forget($: EngineInterface, id: string) {
  return change(async () => {
    const own = await read($, mine)
    const c = await read($, choice)
    const next = own.filter(l => l.id !== id)
    try {
      await $.store.set('mine', next)
    } catch (e) {
      return fail($, id, `Couldn’t delete the theme. ${say(e)}`)
    }
    if ([c.one, ...(c.isPaired ? [c.light, c.dark] : [])].includes(id)) {
      await use($, id, { one: c.one === id ? NORMAL : c.one, light: c.light === id ? START.light : c.light, dark: c.dark === id ? START.dark : c.dark, isPaired: c.isPaired })
    }
    await update($, mine, () => next)
    const m = await read($, marks)
    await mark($, id, { ...m, favorites: m.favorites.filter(x => x !== id) })
  })
}

/** A theme as text, which the add field takes back. */
export const shared = ({ id: _, pair: __, hasDeepButtons: ___, ...look }: Look) => JSON.stringify({ swatchbook: 1, ...look })

// Whether text is a theme file or a piece of one, which stays on this computer. A file can open with comments.
const isCode = (text: string) => /^(\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*[{[]/.test(text) || /"[^"\n]+"\s*:/.test(text)

// Text someone pasted: a shared theme or a VS Code one. A path to a file of either is read first.
async function pasted($: EngineInterface, text: string): Promise<Look | string | undefined> {
  let body = text
  if (/^(~|\/|[A-Za-z]:\\)[^\n]*\.jsonc?$/.test(text)) {
    try {
      body = await $.fs.read(text.startsWith('~') ? `${await home($)}${text.slice(1)}` : text)
    } catch {
      return `Couldn’t read ${text}. Check the path.`
    }
  } else if (!isCode(text)) return undefined
  let value: unknown
  try {
    value = parseLoose(body)
  } catch {
    return 'That isn’t a whole theme. Copy the file from the first { to the last }.'
  }
  if ((value as { swatchbook?: unknown }).swatchbook) return lookFrom(value, 'new') ?? 'Some of that theme’s colors are missing.'
  if (!isVsCodeTheme(value)) return 'That isn’t a color theme.'
  const seed = seedFrom(value, typeof value.name === 'string' ? value.name.slice(0, 40) : 'Pasted theme')
  return seed ? fit(seed, 'new') : 'That theme has no background color.'
}

const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Two words at most, evocative and plain' },
    note: { type: 'string', description: 'Two color impressions in 24 characters at most, like "Deep pine, soft moss". American spelling.' },
    mode: { type: 'string', enum: ['dark', 'light'] },
    ...Object.fromEntries(['background', 'foreground', 'accent', 'danger', 'success', 'warning', 'pro'].map(k => [k, { type: 'string', description: 'Six-digit hex color, such as #1a2b3c' }])),
  },
  required: ['name', 'note', 'mode', 'background', 'foreground', 'accent', 'danger', 'success', 'warning', 'pro'],
  additionalProperties: false,
}

async function invented($: EngineInterface, wish: string): Promise<Look | string> {
  const c = await read($, choice)
  const now = find(await read($, mine), c.one)
  const r = await $.model.complete({
    model: 'sonnet',
    system: 'You design color themes for a desktop chat and coding app. From the person’s words, choose a palette with a clear idea behind it. '
      + 'Tint the background and text toward the idea; avoid plain gray. The background is very dark or very light, never in between. '
      + 'The accent is the one color people will remember. danger stays reddish, success greenish, warning yellowish and pro a fourth hue, all tuned to belong together. '
      + 'If they name a theme or a brand of colors, stay faithful to it. If they ask for a change to the current theme, change only that and keep the rest.',
    prompt: `${now ? `The current theme: ${JSON.stringify({ name: now.name, mode: now.mode, background: now.surfaces[1], foreground: now.text[0], accent: now.accent, danger: now.danger, success: now.success, warning: now.warning, pro: now.pro })}\n\n` : ''}What they want: ${wish.slice(0, 4000)}`,
    schema: SCHEMA,
    maxTokens: 800,
    timeoutMs: 45_000,
  })
  if (!r.isAnswered) return 'Claude did not answer. Try again.'
  let v: Record<string, unknown>
  try {
    v = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)) as Record<string, unknown>
  } catch {
    return 'Claude’s answer wasn’t a theme. Try again.'
  }
  const colors = Object.fromEntries(['background', 'foreground', 'accent', 'danger', 'success', 'warning', 'pro'].map(k => [k, solid(v[k])]))
  if (!colors.background || !colors.foreground || !colors.accent) return 'Claude’s answer wasn’t a theme. Try again.'
  const seed = { ...colors, name: String(v.name ?? 'New theme').slice(0, 40), note: String(v.note ?? '').slice(0, 60), mode: v.mode === 'light' ? 'light' : 'dark' } as Seed
  return fit(seed, 'new')
}

/** Makes a theme from whatever is in the field: words, a pasted theme, or a path to one. */
export async function add($: EngineInterface, typed: string) {
  const text = typed.trim()
  if (!text) return fail($, 'add', 'Describe a theme or paste one first.')
  if ((await read($, view)).busy) return
  await set($, { busy: 'Making', error: '', errorAt: '' })
  try {
    const made = (await pasted($, text)) ?? (await invented($, text))
    if (typeof made === 'string') return await fail($, 'add', made)
    await keep($, made)
  } catch (e) {
    await fail($, 'add', say(e))
  }
}

// ---- Themes from an editor

async function home($: EngineInterface) {
  return (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? ''
}
const EDITORS: [string, string][] = [['.vscode', 'VS Code'], ['.vscode-insiders', 'VS Code Insiders'], ['.cursor', 'Cursor'], ['.windsurf', 'Windsurf'], ['.vscode-oss', 'VSCodium']]

/** Reads the color themes of every editor extension on this computer. */
export async function lookForThemes($: EngineInterface) {
  if ((await read($, view)).busy) return
  await set($, { busy: 'Looking', error: '', errorAt: '', found: null })
  const root = await home($)
  const found = new Map<string, Found>()
  for (const [folder, editor] of EDITORS) {
    const base = `${root}/${folder}/extensions`
    const held = await $.fs.list(base).catch(() => [])
    // The newest version of an extension sorts last, so its themes replace an older one's.
    const each = await Promise.all(held.filter(x => x.kind !== 'file').map(x => x.name).sort().map(name => themesIn($, `${base}/${name}`, editor)))
    for (const f of each.flat()) found.set(f.look.name.toLowerCase(), f)
  }
  const list = [...found.values()].sort((a, b) => a.look.name.localeCompare(b.look.name)).slice(0, MOST_FOUND)
  await set($, { busy: '', found: list })
}

async function themesIn($: EngineInterface, folder: string, from: string): Promise<Found[]> {
  const json = async (path: string) => parseLoose(await $.fs.read(path)) as Record<string, unknown>
  try {
    const about = (await json(`${folder}/package.json`)) as { contributes?: { themes?: { label?: string; uiTheme?: string; path?: string }[] } }
    const themes = about.contributes?.themes
    if (!Array.isArray(themes)) return []
    const words = themes.some(t => t.label?.startsWith('%')) ? await json(`${folder}/package.nls.json`).catch(() => ({})) : {}
    const each = await Promise.all(themes.map(async (t): Promise<Found[]> => {
      if (typeof t.path !== 'string' || !/\.jsonc?$/.test(t.path) || t.path.includes('..')) return []
      try {
        const theme = await json(`${folder}/${t.path.replace(/^\.\//, '')}`)
        if (!isVsCodeTheme(theme)) return []
        const label = t.label?.startsWith('%') ? String((words as Record<string, unknown>)[t.label.slice(1, -1)] ?? theme.name) : t.label
        const seed = seedFrom(theme, String(label ?? theme.name ?? 'Theme').slice(0, 40), t.uiTheme === 'vs' || t.uiTheme === 'hc-light' ? 'light' : 'dark')
        if (!seed) return []
        seed.note = `From ${from}`
        return [{ seed, look: fit(seed, `found:${slug(seed.name)}`, true) }]
      } catch {
        return []
      }
    }))
    return each.flat()
  } catch {
    return []
  }
}
