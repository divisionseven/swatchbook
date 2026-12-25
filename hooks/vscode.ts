import type { Hex, Mode, Seed } from '../types'
import { colorfulness, contrast, luminance, mix, solid } from './color'

type Theme = {
  name?: unknown
  type?: unknown
  include?: unknown
  colors?: Record<string, unknown>
  tokenColors?: unknown
}

/** JSON the way VS Code writes it: with comments and trailing commas. */
export function parseLoose(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    // It has comments or trailing commas.
  }
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      const from = i
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i++
      out += text.slice(from, i + 1)
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2)
      if (i < 0) break
      i++
    } else if (c === ',' && /^(\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*[}\]]/.test(text.slice(i + 1, i + 400))) {
      continue
    } else out += c === '\uFEFF' ? '' : c
  }
  return JSON.parse(out)
}

export const isVsCodeTheme = (value: unknown): value is Theme =>
  typeof value === 'object' && value !== null && typeof (value as Theme).colors === 'object' && (value as Theme).colors !== null

/** The few colors of a VS Code theme that an app needs. */
export function seedFrom(theme: Theme, name: string, kind?: Mode): Seed | undefined {
  const c = theme.colors ?? {}
  const background = solid(c['editor.background']) ?? solid(c['sideBar.background'])
  if (!background) return undefined
  const mode: Mode = kind ?? (luminance(background) > 0.3 ? 'light' : 'dark')
  const pick = (...names: string[]) => names.map(n => solid(c[n], background)).find(x => x !== undefined)
  const foreground = pick('editor.foreground', 'foreground', 'sideBar.foreground') ?? (mode === 'dark' ? '#e6e6e6' : '#222222')
  // The accent is the first of these that has a color of its own and can be seen.
  const isAccent = (x: Hex | undefined): x is Hex => x !== undefined && colorfulness(x) > 0.18 && contrast(x, background) > 1.9
  const accents = ['button.background', 'activityBarBadge.background', 'textLink.foreground', 'badge.background', 'focusBorder', 'progressBar.background', 'tab.activeBorder', 'tab.activeBorderTop', 'editorCursor.foreground', 'list.highlightForeground', 'terminal.ansiBlue']
    .map(n => solid(c[n], background))
  const accent = accents.find(isAccent) ?? tokenColor(theme, /^(keyword|storage)/, background) ?? mix(foreground, background, 0.3)
  const seed: Seed = { name, mode, background, foreground, accent }
  const more: [keyof Seed, Hex | undefined][] = [
    ['side', pick('sideBar.background', 'activityBar.background')],
    ['danger', pick('terminal.ansiRed', 'errorForeground', 'editorError.foreground', 'gitDecoration.deletedResourceForeground')],
    ['success', pick('terminal.ansiGreen', 'gitDecoration.addedResourceForeground', 'gitDecoration.untrackedResourceForeground') ?? tokenColor(theme, /^string/, background)],
    ['warning', pick('terminal.ansiYellow', 'editorWarning.foreground', 'list.warningForeground')],
    ['pro', pick('terminal.ansiMagenta') ?? tokenColor(theme, /^constant/, background)],
    ['modified', pick('gitDecoration.modifiedResourceForeground')],
    ['conflicting', pick('gitDecoration.conflictingResourceForeground')],
  ]
  for (const [key, value] of more) if (value && (key === 'side' || colorfulness(value) > 0.1)) Object.assign(seed, { [key]: value })
  return seed
}

function tokenColor(theme: Theme, scope: RegExp, ground: Hex): Hex | undefined {
  for (const t of Array.isArray(theme.tokenColors) ? theme.tokenColors : []) {
    const scopes = [t?.scope].flat().filter((s): s is string => typeof s === 'string').flatMap(s => s.split(',')).map(s => s.trim())
    const color = solid(t?.settings?.foreground, ground)
    if (color && scopes.some(s => scope.test(s))) return color
  }
  return undefined
}
