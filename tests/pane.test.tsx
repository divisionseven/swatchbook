import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

const PANE = {
  plugin: 'swatchbook', component: 'Pane', requestId: 'swatchbook',
  props: { title: 'Themes', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const open = { command: 'themes', args: '', origin: { kind: 'user' }, presentation: 'inline' } as never
const start = { source: 'startup', cwd: '/repo' } as never
const LANTERN = JSON.stringify({ name: 'Pine Lantern', type: 'dark', colors: { 'editor.background': '#12201b', 'editor.foreground': '#d8e6dc', 'button.background': '#e8a24a' }, tokenColors: [] })

function app(on: Parameters<TestBody>[1], saved: Record<string, unknown> = {}, files: Record<string, string> = {}) {
  const s = { saved, themes: [] as unknown[], copied: '', answer: '', asked: '', refuses: false }
  on('store.get', (_, e) => ({ value: saved[e.key] }))
  on('store.set', (_, e) => { saved[e.key] = e.value; return { value: undefined } })
  on('theme.set', (_, e) => { if (s.refuses) throw new Error('no such color'); s.themes.push(e); return { value: undefined } as never })
  on('theme.clear', () => { s.themes.push(null); return { value: undefined } as never })
  on('env.get', (_, e) => ({ value: e.name === 'HOME' ? '/home/ana' : undefined }) as never)
  on('fs.read', (_, e) => { const f = files[e.path]; if (f === undefined) throw new Error('No such file'); return { value: f } as never })
  on('fs.list', (_, e) => {
    const names = [...new Set(Object.keys(files).filter(p => p.startsWith(`${e.path}/`)).map(p => p.slice(e.path.length + 1).split('/')[0]))]
    return { value: names.map(name => ({ name, kind: 'directory' })) } as never
  })
  on('model.complete', (_, e) => { s.asked = JSON.stringify(e); return { value: { isAnswered: s.answer !== '', text: s.answer } } as never })
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('command.register', () => ({ value: undefined }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.scroll', () => ({ value: undefined }) as never)
  on('ui.toast', () => ({ value: undefined }))
  on('ui.copy', (_, e) => { s.copied = e.text ?? ''; return { value: { isCopied: true } } as never })
  return s
}
type Saved = { choice?: { one: string; light: string; dark: string; isPaired: boolean }; mine?: { id: string; name: string }[]; marks?: { favorites: string[]; hidden: string[] } }

test('picks a theme, follows light and dark, and goes back to the default', async ($, on) => {
  const s = app(on)
  const saved = s.saved as Saved
  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
    await $.command.run(open)
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'use:catppuccin-latte' })
    expect(saved.choice?.one).toBe('catppuccin-latte')
    await ui.press({ key: 'pair' })
    expect(saved.choice).toEqual({ one: 'catppuccin-latte', light: 'catppuccin-latte', dark: 'catppuccin-mocha', isPaired: true })
    await ui.press({ key: 'use:nord' })
    expect([saved.choice?.light, saved.choice?.dark]).toEqual(['catppuccin-latte', 'nord'])
    await ui.press({ key: 'use:normal' })
    expect(saved.choice?.isPaired).toBe(false)
    expect(s.themes[s.themes.length - 1]).toBe(null)
    await ui.unmount()
  }
})

test('says so by the theme when the app refuses it, and keeps the old choice', async ($, on) => {
  const s = app(on)
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'use:nord' })
  s.refuses = true
  await ui.press({ key: 'use:dracula' })
  expect(await ui.find({ type: 'Text', text: /Couldn’t use this theme/ })).toBeDefined()
  expect((s.saved as Saved).choice?.one).toBe('nord')
})

test('stars, hides and brings back themes', async ($, on) => {
  const saved = app(on).saved as Saved
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'star:nord' })
  await ui.press({ key: 'star:vesper' })
  expect(saved.marks?.favorites).toEqual(['vesper', 'nord'])
  expect(await ui.find({ type: 'Text', text: /^Favorites/ })).toBeDefined()
  await ui.press({ key: 'more:nord' })
  await ui.press({ key: 'hide:nord' })
  expect(saved.marks).toEqual({ favorites: ['vesper'], hidden: ['nord'] })
  expect(await ui.find({ key: 'use:nord' })).toBeUndefined()
  await ui.press({ key: 'toggle:hidden' })
  await ui.press({ key: 'more:nord' })
  await ui.press({ key: 'hide:nord' })
  expect(saved.marks?.hidden).toEqual([])
})

test('adds a pasted theme, shares it, and deletes it only on the second press', async ($, on) => {
  const s = app(on)
  const saved = s.saved as Saved
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const add = async (text: string) => {
    await ui.press({ key: 'add' })
    const field = (await ui.findAll({ type: 'Input' })).map(x => String(x.key)).find(k => k.startsWith('wish-')) ?? ''
    // Return in the field adds it.
    await ui.input({ key: field, text })
  }
  await add(LANTERN)
  expect(saved.choice?.one).toBe('my-pine-lantern')
  expect(s.asked).toBe('')
  await ui.press({ key: 'more:my-pine-lantern' })
  await ui.press({ key: 'share:my-pine-lantern' })
  await add(s.copied)
  expect(saved.mine?.map(l => l.id)).toEqual(['my-pine-lantern-2', 'my-pine-lantern'])
  await ui.press({ key: 'star:my-pine-lantern-2' })
  await ui.press({ key: 'more:my-pine-lantern-2' })
  await ui.press({ key: 'ask:my-pine-lantern-2' })
  expect(saved.mine?.length).toBe(2)
  await ui.press({ key: 'forget:my-pine-lantern-2' })
  expect(saved.mine?.map(l => l.id)).toEqual(['my-pine-lantern'])
  expect([saved.choice?.one, saved.marks?.favorites.length]).toEqual(['normal', 0])
  await add('{ "name": "half')
  expect(await ui.find({ type: 'Text', text: /isn’t a whole theme/ })).toBeDefined()
})

test('deleting one theme of a pair keeps the other in use', async ($, on) => {
  const saved = app(on).saved as Saved
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'use:catppuccin-latte' })
  await ui.press({ key: 'pair' })
  await ui.press({ key: 'add' })
  const field = (await ui.findAll({ type: 'Input' })).map(x => String(x.key)).find(k => k.startsWith('wish-')) ?? ''
  await ui.input({ key: field, text: '~/nope/theme.json' })
  expect(await ui.find({ type: 'Text', text: /Couldn’t read ~.nope.theme.json/ })).toBeDefined()
  await ui.input({ key: field, text: LANTERN })
  expect([saved.choice?.light, saved.choice?.dark]).toEqual(['catppuccin-latte', 'my-pine-lantern'])
  await ui.press({ key: 'more:my-pine-lantern' })
  await ui.press({ key: 'ask:my-pine-lantern' })
  await ui.press({ key: 'forget:my-pine-lantern' })
  expect(saved.choice).toEqual({ one: 'normal', light: 'catppuccin-latte', dark: 'github-dark', isPaired: true })
})

test('never sends a pasted theme to Claude, whole or not', async ($, on) => {
  const s = app(on)
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (const text of [`// Pine\n/* v2 */\n${LANTERN}`, '"editor.background": "#12201b",', '// Pine\n{ "name": ', '[1, 2]', '/home/ana/missing.json']) {
    if (!(await ui.find({ key: 'make' }))) await ui.press({ key: 'add' })
    const field = (await ui.findAll({ type: 'Input' })).map(x => String(x.key)).find(k => k.startsWith('wish-')) ?? ''
    await ui.input({ key: field, text })
    expect([text, s.asked]).toEqual([text, ''])
  }
  expect((s.saved as Saved).mine?.length).toBe(1)
})

test('makes a theme from words, and says when Claude gives none', async ($, on) => {
  const s = app(on)
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'add' })
  const field = (await ui.findAll({ type: 'Input' })).map(x => String(x.key)).find(k => k.startsWith('wish-')) ?? ''
  await ui.input({ key: field, text: 'rain on slate roofs' })
  await ui.press({ key: 'make' })
  expect(await ui.find({ type: 'Text', text: /did not answer/ })).toBeDefined()
  s.answer = JSON.stringify({ name: 'Wet Slate', note: 'Blue gray, lichen', mode: 'dark', background: '#16202a', foreground: '#d5dee6', accent: '#7fb2d6', danger: '#e07a7a', success: '#86b58a', warning: '#d9b45c', pro: '#a99bd0' })
  await ui.press({ key: 'make' })
  expect(s.asked.includes('rain on slate roofs')).toBe(true)
  expect((s.saved as Saved).mine?.[0]?.name).toBe('Wet Slate')
})

test('finds the themes of VS Code extensions and adds one', async ($, on) => {
  const base = '/home/ana/.vscode/extensions/ana.pine-1.0.0'
  const s = app(on, {}, {
    [`${base}/package.json`]: JSON.stringify({ contributes: { themes: [{ label: '%pine%', uiTheme: 'vs-dark', path: './themes/pine.json' }, { label: 'Outside', path: '../../secret.json' }] } }),
    [`${base}/package.nls.json`]: JSON.stringify({ pine: 'Pine at Night' }),
    [`${base}/themes/pine.json`]: LANTERN,
  })
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'add' })
  await ui.press({ key: 'look' })
  expect(await ui.find({ key: 'keep:found:outside' })).toBeUndefined()
  await ui.press({ key: 'keep:found:pine-at-night' })
  expect((s.saved as Saved).choice?.one).toBe('my-pine-at-night')
})

test('a new session paints the saved choice, and ignores damaged data', async ($, on) => {
  const s = app(on, { choice: { one: 'gone', light: 'nord', dark: 7, isPaired: true }, mine: [{ id: 'my-x' }, null], marks: { favorites: ['nord', 'gone', 'nord'], hidden: 'all' } })
  await $.session.start(start)
  expect(s.themes.length).toBe(1)
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^Yours/ })).toBeUndefined()
  expect((await ui.findAll({ key: 'use:nord' })).length).toBe(1)
})

test('follows a theme picked in another session', async ($, on) => {
  const s = app(on, { choice: { one: 'gruvbox-light', light: 'gruvbox-light', dark: 'nord', isPaired: false } })
  const now = () => s.themes.length
  await $.session.start(start)
  expect(now()).toBe(1)
  // Nothing new: nothing is painted again.
  await $.command.run(open)
  expect(now()).toBe(1)
  s.saved.choice = { one: 'blackout', light: 'gruvbox-light', dark: 'blackout', isPaired: false }
  s.saved.marks = { favorites: ['nord'], hidden: [] }
  await $.command.run(open)
  expect(now()).toBe(2)
  expect(JSON.stringify(s.themes[1]) === JSON.stringify(s.themes[0])).toBe(false)
  s.saved.choice = { one: 'normal', light: 'gruvbox-light', dark: 'blackout', isPaired: false }
  await $.command.run(open)
  expect([now(), s.themes[2]]).toEqual([3, null])
  // A pick here still wins, and the star from the other session is kept.
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'use:dracula' })
  await $.command.run(open)
  expect([(s.saved as Saved).choice?.one, now(), (s.saved as Saved).marks?.favorites]).toEqual(['dracula', 4, ['nord']])
  await ui.unmount()
})

test('edits a theme of theirs in place, and undo puts it back', async ($, on) => {
  const s = app(on)
  const saved = s.saved as { mine?: Record<string, unknown>[]; choice?: { one: string } }
  await $.command.run(open)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const field = async (start: string) => (await ui.findAll({ type: 'Input' })).map(x => String(x.key)).find(k => k.startsWith(start)) ?? ''
  await ui.press({ key: 'add' })
  await ui.input({ key: await field('wish-'), text: LANTERN })
  const before = saved.mine?.[0]
  await ui.press({ key: 'use:nord' })
  await ui.press({ key: 'more:my-pine-lantern' })
  await ui.press({ key: 'edit:my-pine-lantern' })
  // A pasted theme is not sent, and no answer changes nothing.
  await ui.input({ key: await field('tune-'), text: LANTERN })
  expect(s.asked).toBe('')
  await ui.input({ key: await field('tune-'), text: 'a blue accent' })
  expect(await ui.find({ type: 'Text', text: /did not answer/ })).toBeDefined()
  expect(saved.mine?.[0]).toEqual(before)
  s.answer = JSON.stringify({ accent: '#6fb3ff' })
  await ui.input({ key: await field('tune-'), text: 'a blue accent' })
  const after = saved.mine?.[0]
  expect(after?.accent === before?.accent).toBe(false)
  expect({ ...after, accent: before?.accent }).toEqual(before)
  expect([saved.mine?.length, saved.choice?.one]).toEqual([1, 'my-pine-lantern'])
  await ui.press({ key: 'undo:my-pine-lantern' })
  expect(saved.mine?.[0]).toEqual(before)
  expect(saved.choice?.one).toBe('nord')
  await ui.press({ key: 'more:my-pine-lantern' })
  await ui.press({ key: 'edit:my-pine-lantern' })
  await ui.input({ key: await field('tune-'), text: 'a blue accent' })
  await ui.press({ key: 'done:my-pine-lantern' })
  expect(saved.mine?.[0]).toEqual(after)
})

test('repaints when another session edits the theme in use', async ($, on) => {
  const look = { id: 'my-x', name: 'X', note: '', mode: 'dark', surfaces: ['#0d1512', '#12201b', '#182620', '#1f2d27'], text: ['#e8f0ea', '#c0ccc4', '#9aa89f'], accent: '#e8a24a', danger: '#f2777a', success: '#8fc77a', warning: '#e5b567', pro: '#b49ce1' }
  const s = app(on, { mine: [look], choice: { one: 'my-x', light: 'github-light', dark: 'my-x', isPaired: false } })
  await $.session.start(start)
  s.saved.mine = [{ ...look, accent: '#6fb3ff' }]
  await $.command.run(open)
  expect(s.themes.length).toBe(2)
  await $.command.run(open)
  expect(s.themes.length).toBe(2)
})
