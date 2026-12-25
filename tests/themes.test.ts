import { expect, test } from 'claude-code/testing'

import { contrast } from '../hooks/color'
import { COLLECTION } from '../hooks/collection'
import { CODE_THEMES, colorsOf, colorsOfPair, fit, lookFrom } from '../hooks/look'
import { isVsCodeTheme, parseLoose, seedFrom } from '../hooks/vscode'

const wontPaint = (r: { problems?: readonly string[] }) => (r.problems ?? []).filter(p => /won.t paint/.test(p))

test('the app paints every theme, alone and in its pair', async () => {
  const byId = new Map(COLLECTION.map(l => [l.id, l]))
  expect(byId.size).toBe(COLLECTION.length)
  for (const l of COLLECTION) {
    expect([l.id, wontPaint(colorsOf(l))]).toEqual([l.id, []])
    if (l.codeTheme) expect((CODE_THEMES[l.mode] as readonly string[]).includes(l.codeTheme)).toBe(true)
    if (!l.pair) continue
    const other = byId.get(l.pair)
    expect(other !== undefined && other.mode !== l.mode).toBe(true)
    if (other) expect(wontPaint(l.mode === 'light' ? colorsOfPair(l, other) : colorsOfPair(other, l))).toEqual([])
  }
})

test('text reads on every surface of every theme', async () => {
  for (const l of COLLECTION) {
    const [main, , muted] = l.text
    for (const s of l.surfaces) {
      expect([l.id, contrast(main, s) >= 9]).toEqual([l.id, true])
      expect([l.id, contrast(muted, s) >= 4.5]).toEqual([l.id, true])
    }
  }
})

test('a hard-to-read palette comes out readable', async () => {
  for (const [background, foreground, mode] of [['#202020', '#3a3a3a', 'dark'], ['#f8f8f8', '#dddddd', 'light'], ['#777777', '#888888', 'dark']] as const) {
    const l = fit({ name: 'Murk', mode, background, foreground, accent: background }, 'x')
    expect(wontPaint(colorsOf(l))).toEqual([])
    for (const s of l.surfaces) expect(contrast(l.text[0], s) >= 4.5).toBe(true)
  }
})

test('any palette at all becomes a theme the app paints', async () => {
  let n = 7
  const next = () => (n = (n * 48271) % 2147483647)
  const color = () => `#${(next() % 0xffffff).toString(16).padStart(6, '0')}` as const
  for (let i = 0; i < 40; i++) {
    const seed = { name: 'Any', mode: i % 2 ? 'light' : 'dark', background: color(), foreground: color(), accent: color(), danger: color(), success: color(), warning: color(), pro: color() } as const
    expect([seed, wontPaint(colorsOf(fit(seed, 'x')))]).toEqual([seed, []])
  }
})

test('reads a VS Code theme with comments and trailing commas', async () => {
  const theme = parseLoose('{ // mine\n "name": "Pine // Lantern", /* x */ "type": "dark", "colors": { "editor.background": "#12201b", "editor.foreground": "#d8e6dcff", }, "tokenColors": [], }')
  expect(isVsCodeTheme(theme)).toBe(true)
  if (!isVsCodeTheme(theme)) return
  const seed = seedFrom(theme, 'Pine')
  expect(seed?.background).toBe('#12201b')
  expect(seed?.mode).toBe('dark')
})

test('refuses values that are not a theme', async () => {
  for (const x of [null, 1, 'x', [], {}, { name: 'a' }, { ...COLLECTION[0], accent: 'red' }, { ...COLLECTION[0], surfaces: ['#000000'] }]) expect(lookFrom(x)).toBeUndefined()
  expect(isVsCodeTheme({ colors: 3 })).toBe(false)
})
