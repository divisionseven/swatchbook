import type { ThemeColors } from 'claude-code'

import type { Hex, Look, Seed } from '../types'
import { contrast, luminance, mix, readable, solid } from './color'
import { makeColors } from './make-colors.js'

// The code themes the desktop app offers in its settings. It ignores any other name.
export const CODE_THEMES = {
  dark: [
    'claude-dark', 'github-dark', 'github-dark-dimmed', 'github-dark-high-contrast', 'pierre-dark', 'vscode-dark', 'one-dark-pro',
    'dracula', 'dracula-soft', 'catppuccin-mocha', 'nord', 'solarized-dark', 'vitesse-dark', 'min-dark', 'monokai', 'tokyo-night',
    'night-owl', 'rose-pine', 'ayu-dark', 'slack-dark',
  ],
  light: [
    'claude-light', 'github-light', 'github-light-high-contrast', 'pierre-light', 'vscode-light', 'one-light', 'catppuccin-latte',
    'solarized-light', 'vitesse-light', 'min-light', 'rose-pine-dawn', 'slack-ochin',
  ],
} as const

const USUAL = {
  dark: { danger: '#f2777a', success: '#8fc77a', warning: '#e5b567', pro: '#b49ce1' },
  light: { danger: '#c93c37', success: '#3c7d3a', warning: '#a06a0c', pro: '#7a52b3' },
} as const

const onWhite = (c: Hex) => contrast(c, '#ffffff')
const darker = (c: Hex, by: number) => mix(c, '#000000', by)

// A pastel turns muddy when it is darkened until white text fits on it. So text takes the color as
// it is, and buttons take it with dark text on top, only deep enough for a switch's white knob to show.
function role(seed: Hex) {
  let fill = seed
  while (onWhite(fill) < 2.1) fill = darker(fill, 0.02)
  const hover = darker(fill, 0.1)
  return { seed, fillShade: 400, stops: { 250: seed, 300: seed, 400: fill, 450: hover, 500: hover } }
}
// White labels on deeper fills, for the theme made around them.
const deep = (seed: Hex) => ({ seed, fillShade: 500 })

// On a light page the design system's own steps from one color already read well.
const paint = (l: Look) => (l.mode === 'light' ? (c: Hex) => c : l.hasDeepButtons ? deep : role)

const half = (l: Look) => ({
  roles: {
    accent: paint(l)(l.accent), danger: paint(l)(l.danger), pro: paint(l)(l.pro),
    success: l.hasDeepButtons ? l.success : paint(l)(l.success), warning: l.hasDeepButtons ? l.warning : paint(l)(l.warning),
  },
  gray: {
    anchors: {
      'surface-0': l.surfaces[0], 'surface-1': l.surfaces[1], 'surface-2': l.surfaces[2], 'surface-3': l.surfaces[3],
      'text-primary': l.text[0], 'text-secondary': l.text[1], 'text-muted': l.text[2],
    },
  },
  git: { added: l.success, removed: l.danger, modified: l.modified ?? l.accent, merged: l.pro, conflicting: l.conflicting ?? l.warning },
})

const codeThemeOf = (l: Look) => ((CODE_THEMES[l.mode] as readonly string[]).includes(l.codeTheme ?? '') ? { [l.mode]: l.codeTheme } : {})

/** One theme, which holds the app in its own mode. */
export const colorsOf = (l: Look): { theme: ThemeColors; problems: string[] } =>
  makeColors({ label: l.name.slice(0, 64), only: l.mode, [l.mode]: half(l), codeTheme: codeThemeOf(l) })

/** Two themes, one for each mode, that change when the app does. */
export const colorsOfPair = (light: Look, dark: Look): { theme: ThemeColors; problems: string[] } =>
  makeColors({ label: `${light.name} and ${dark.name}`.slice(0, 64), light: half(light), dark: half(dark), codeTheme: { ...codeThemeOf(light), ...codeThemeOf(dark) } })

function paints(l: Look) {
  try {
    return !colorsOf(l).problems.some(p => p.startsWith("Desktop won't paint"))
  } catch {
    // Its surfaces don't go from dark to light in order.
    return false
  }
}

/**
 * A whole theme from a few colors, with text bright or dark enough to read everywhere.
 * Asking whether the app would paint it takes a moment, so a drawing alone can skip that.
 */
export function fit(seed: Seed, id: string, isForDrawing = false): Look {
  const isDark = seed.mode === 'dark'
  const usual = USUAL[seed.mode]
  let bg = seed.background
  // A mid-tone page leaves no room for text on either side of it.
  for (let i = 0; i < 40 && (isDark ? luminance(bg) > 0.045 : luminance(bg) < 0.72); i++) bg = mix(bg, isDark ? '#000000' : '#ffffff', 0.06)
  const fg = readable(seed.foreground, [bg], 7)
  const isSideUsable = seed.side !== undefined && luminance(seed.side) < luminance(bg) && contrast(seed.side, bg) < 1.25
  // Each round draws the surfaces closer together and the colors further from them, until the app would paint it.
  for (let round = 0; ; round++) {
    const tight = 0.6 ** round
    const [bold, clear] = [3 + round * 0.5, 3.6 + round * 0.4]
    // Steps tinted by the text look best. Plain ones always keep their order.
    const step = (n: number) => mix(bg, round < 3 ? fg : isDark ? '#ffffff' : '#000000', n)
    const page = isSideUsable && seed.side && round < 3 ? seed.side : isDark ? mix(bg, '#000000', 0.16) : step(0.045)
    const surfaces: Look['surfaces'] = isDark ? [page, bg, step(0.03 * tight), step(0.07 * tight)] : [page, mix(page, bg, 0.6), bg, bg]
    const all = [...surfaces]
    const text0 = readable(fg, all, 9)
    const look: Look = {
      id, name: seed.name, note: seed.note ?? '', mode: seed.mode, surfaces,
      text: [text0, readable(mix(text0, bg, 0.2), all, 6), readable(mix(text0, bg, 0.4), all, 4.6)],
      accent: readable(seed.accent, all, bold),
      danger: readable(seed.danger ?? usual.danger, all, clear),
      success: readable(seed.success ?? usual.success, all, clear),
      warning: readable(seed.warning ?? usual.warning, all, clear),
      pro: readable(seed.pro ?? usual.pro, all, clear),
      ...(seed.modified ? { modified: readable(seed.modified, all, clear) } : {}),
      ...(seed.conflicting ? { conflicting: readable(seed.conflicting, all, clear) } : {}),
      ...(seed.codeTheme ? { codeTheme: seed.codeTheme } : {}),
    }
    if (isForDrawing || round > 7 || paints(look)) return look
  }
}

export type Changes = Partial<Pick<Seed, 'mode' | 'background' | 'foreground' | 'accent' | 'danger' | 'success' | 'warning' | 'pro'>>

/** A theme with only what was asked for changed. A new page or text color moves every shade, so then all of it is fitted again. */
export function retune(look: Look, changes: Changes): Look {
  const moved = changes.mode !== undefined || changes.background !== undefined || changes.foreground !== undefined
  if (!moved) {
    const next = { ...look }
    for (const k of ['accent', 'danger', 'success', 'warning', 'pro'] as const) {
      const color = changes[k]
      if (color) next[k] = readable(color, look.surfaces, k === 'accent' ? 3 : 3.6)
    }
    if (paints(next)) return next
  }
  const { accent, danger, success, warning, pro, modified, conflicting, codeTheme } = look
  const seed: Seed = {
    name: look.name, note: look.note, mode: look.mode, background: look.surfaces[1], foreground: look.text[0],
    accent, danger, success, warning, pro,
    ...(changes.background || changes.mode ? {} : { side: look.surfaces[0] }),
    ...(modified ? { modified } : {}), ...(conflicting ? { conflicting } : {}), ...(codeTheme ? { codeTheme } : {}),
    ...changes,
  }
  return fit(seed, look.id)
}

/** A theme from stored or pasted data, or undefined if it isn't one. */
export function lookFrom(value: unknown, id?: string): Look | undefined {
  const v = value as Partial<Record<keyof Look, unknown>> | null
  if (typeof v !== 'object' || v === null || typeof v.name !== 'string') return undefined
  const list = (x: unknown, n: number) => {
    const found = Array.isArray(x) ? x.slice(0, n).map(c => solid(c)) : []
    return found.length === n && found.every(c => c !== undefined) ? (found as Hex[]) : undefined
  }
  const surfaces = list(v.surfaces, 4)
  const text = list(v.text, 3)
  const [accent, danger, success, warning, pro] = [v.accent, v.danger, v.success, v.warning, v.pro].map(c => solid(c))
  if (!surfaces || !text || !accent || !danger || !success || !warning || !pro) return undefined
  const [modified, conflicting] = [solid(v.modified), solid(v.conflicting)]
  const look: Look = {
    id: id ?? String(v.id ?? ''), name: v.name.slice(0, 40), note: typeof v.note === 'string' ? v.note.slice(0, 80) : '', mode: v.mode === 'light' ? 'light' : 'dark',
    surfaces: surfaces as Look['surfaces'], text: text as Look['text'], accent, danger, success, warning, pro,
    ...(modified ? { modified } : {}), ...(conflicting ? { conflicting } : {}), ...(typeof v.codeTheme === 'string' ? { codeTheme: v.codeTheme } : {}),
  }
  return paints(look) ? look : undefined
}
