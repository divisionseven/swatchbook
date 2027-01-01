export type Hex = `#${string}`
export type Mode = 'light' | 'dark'
export type Look = {
  id: string
  name: string
  note: string
  mode: Mode
  /** Page, cards, panels, menus. Darkest first in both modes, so a light theme's page is its darkest surface. */
  surfaces: [Hex, Hex, Hex, Hex]
  /** Main, secondary and muted text. */
  text: [Hex, Hex, Hex]
  accent: Hex
  danger: Hex
  success: Hex
  warning: Hex
  pro: Hex
  /** Changed files and conflicts, where they shouldn't be `accent` and `warning`. */
  modified?: Hex
  conflicting?: Hex
  /** Colors for code: a name from `CODE_THEMES`. Left out, code keeps the app's own. */
  codeTheme?: string
  /** The theme to pair it with when the app changes between light and dark. */
  pair?: string
  hasDeepButtons?: true
}

/** The few colors a theme starts from. `fit` in hooks/look.ts works out the rest. */
export type Seed = {
  name: string
  note?: string
  mode: Mode
  background: Hex
  /** The sidebar, where the original has one of its own. */
  side?: Hex
  foreground: Hex
  accent: Hex
  danger?: Hex
  success?: Hex
  warning?: Hex
  pro?: Hex
  modified?: Hex
  conflicting?: Hex
  codeTheme?: string
}

/** What is in use. `light` and `dark` are the pair for when `isPaired`; `one` is the theme when it isn't. */
export type Choice = { one: string; light: string; dark: string; isPaired: boolean }
/** A theme found in an editor on this computer. */
export type Found = { look: Look; seed: Seed }
/** Theme ids: the starred ones, newest first, and the built-in ones put out of sight. */
export type Marks = { favorites: string[]; hidden: string[] }
export type View = {
  find: string
  isAdding: boolean
  /** Themes from the person's editors, once they asked for them. */
  found: Found[] | null
  busy: '' | 'Making' | 'Looking' | 'Changing'
  error: string
  /** Where the error shows: `add`, or a theme's id. */
  errorAt: string
  /** The theme whose actions show. */
  menu: string
  /** The theme of theirs being changed, and how to put it back once something has. */
  edit: { id: string; was: { look: Look; choice: Choice; used: Choice } | null } | null
  /** Its delete waits for a second press. */
  isSure: boolean
  /** Whether the hidden themes show. */
  isHiddenOpen: boolean
  /** Counts up to empty the field. */
  draftId: number
}

declare module 'claude-code' {
  interface PluginState {
    'swatchbook': { choice: Shaped<Choice>; mine: Shaped<Look[]>; marks: Shaped<Marks>; view: Shaped<View> }
  }
}
