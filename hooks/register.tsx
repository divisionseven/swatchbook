import { atom, read } from 'claude-code'
import type { Register, RenderChildren } from 'claude-code'

import type { Look } from '../types'
import { FIRST, NORMAL, NO_MARKS, START, add, follow, forget, keepFound, lookForThemes, pick, restore, set, shared, startEdit, endEdit, toggleFavorite, toggleHidden, togglePair, tune, undoEdit } from './actions'
import { COLLECTION } from './collection'
import { ADD, preview } from './preview'
import { drawnAs, freeScroll, ready } from './scroll'

// The same values as in actions.ts: the engine wants them declared in each file that reads them.
const choice = atom({ plugin: 'swatchbook', key: 'choice' } as const, START, { shape: 'choice-1' })
const mine = atom({ plugin: 'swatchbook', key: 'mine' } as const, [], { shape: 'mine-1' })
const marks = atom({ plugin: 'swatchbook', key: 'marks' } as const, NO_MARKS, { shape: 'marks-1' })
const view = atom({ plugin: 'swatchbook', key: 'view' } as const, FIRST, { shape: 'view-2' })

const PANE = 'swatchbook'
// The pixels in one column of the desktop's font.
const COLUMN = 8.7
// Room at each side of the pane for a focused field's outline, which its scrolling box would cut off.
const REACH = 4 / COLUMN
// Centers the two actions on a card's two lines of words.
const ACTIONS_UP = 0.15
const CARD = 150
const GAP = 12

// Drawn as pictures, so they can't take the theme's text color: this gray clears 3:1 on dark and light alike.
const MID = '#7a7f89'
const RED = '#e5534f'
const GOLD = '#d9a013'
const LINE = '#8d929c33'
const PANEL = '#8d929c14'
const RAISED = '#ffffff1a'
const EDGE = '#8d929c66'
const EDGE_LIT = '#8d929cb3'
const CLEAR = '#8d929c00'

const PATHS = {
  edit: '<path d="M10.500 3l2.500 2.500-7.500 7.500-3 .5.5-3zM9 4.500l2.500 2.500"/>',
  undo: '<path d="M5.500 3L2.800 5.700l2.700 2.700"/><path d="M3 5.700h6.200a3.600 3.600 0 010 7.200H6"/>',
  plus: '<path d="M8 3.500v9M3.500 8h9"/>',
  spark: '<path d="M8 2.600c.5 3.300 2.100 4.900 5.400 5.400-3.300.5-4.900 2.100-5.400 5.400-.5-3.300-2.100-4.900-5.400-5.400 3.300-.5 4.900-2.100 5.400-5.400z"/>',
  editor: '<path d="M5.500 5L2.500 8l3 3M10.500 5l3 3-3 3"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  more: `<g fill="${MID}" stroke="none"><circle cx="3.500" cy="8" r="1.200"/><circle cx="8" cy="8" r="1.200"/><circle cx="12.500" cy="8" r="1.200"/></g>`,
  copy: '<rect x="5.800" y="5.800" width="7.400" height="7.400" rx="1.700"/><path d="M10.200 3.300V3.200c0-.5-.4-.9-.9-.9H4c-.9 0-1.700.8-1.700 1.700v5.300c0 .5.4.9.9.9h.1"/>',
  trash: '<path d="M3 4.500h10M6.300 4.500V3.200h3.400v1.300M4.300 4.500l.6 8.300h6.200l.6-8.300M6.800 7v3.500M9.200 7v3.500"/>',
  star: '<path d="M8 2.500l1.700 3.500 3.800.5-2.800 2.700.7 3.800L8 11.200 4.600 13l.7-3.800L2.500 6.500l3.800-.5z"/>',
  starred: `<path fill="${GOLD}" stroke="${GOLD}" d="M8 2.500l1.700 3.500 3.800.5-2.800 2.700.7 3.800L8 11.200 4.600 13l.7-3.800L2.500 6.500l3.800-.5z"/>`,
  hide: '<path d="M2.500 8S4.500 4.300 8 4.300 13.500 8 13.500 8 11.500 11.700 8 11.700 2.500 8 2.500 8zM3.500 12.500l9-9"/>',
  show: '<path d="M2.500 8S4.500 4.300 8 4.300 13.500 8 13.500 8 11.500 11.700 8 11.700 2.500 8 2.500 8z"/><circle cx="8" cy="8" r="1.700"/>',
  right: '<path d="M6.300 4.300L10 8l-3.700 3.700"/>',
  down: '<path d="M4.300 6.300L8 10l3.700-3.700"/>',
  alert: '<circle cx="8" cy="8" r="5.500"/><path d="M8 5.300v3.200M8 10.700v.1"/>',
  off: '<rect x="2.500" y="2.500" width="11" height="11" rx="3"/>',
  on: '<rect x="2.500" y="2.500" width="11" height="11" rx="3"/><path d="M5.200 8.200l2 2 3.700-4.200"/>',
  busy: '<circle cx="8" cy="8" r="5.500" opacity=".28"/><path d="M8 2.500a5.500 5.500 0 015.500 5.500"><animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="0.7s" repeatCount="indefinite"/></path>',
  blank: '',
} as const
type IconName = keyof typeof PATHS
const iconSvg = (name: IconName, width: number, height: number, color = MID) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${8 - width / 2} ${8 - height / 2} ${width} ${height}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`

// What is in the add field. The engine tells it on every change, and a button needs it at once.
let typed = ''
// The same for the field that says what to change.
let wished = ''

/** How often to look for a theme picked in another session, in milliseconds. */
const FOLLOW = 1000
let following: { cancel: () => void } | undefined

export const register: Register = on => {
  freeScroll(on, PANE)

  on('session.start', async ($, e, next) => {
    await restore($)
    following?.cancel()
    following = $.clock.every(FOLLOW, () => follow($))
    const about = { description: 'Pick a color theme, or add your own', immediate: true } as const
    try {
      await $.command.register({ name: 'themes', ...about })
    } catch {
      await $.command.register({ name: 'swatchbook', ...about })
    }
    return next(e)
  })

  on('command.run', { command: ['themes', 'swatchbook'] }, async $ => {
    typed = ''
    await follow($)
    await set($, { ...FIRST, draftId: (await read($, view)).draftId + 1 })
    await $.ui.open({ id: PANE, title: 'Themes' })
    const c = await read($, choice)
    // Best effort: the theme in use may be far down the list.
    if (!c.isPaired && c.one !== NORMAL) await $.ui.scroll({ to: { key: drawnAs(`use:${c.one}`) }, in: PANE, block: 'center' }).catch(() => undefined)
    return {}
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const Svg = e.surface === 'terminal' ? null : $.ui.resolve(e).Svg
    const isDesktop = e.surface === 'desktop'
    const NONE = isDesktop ? 0.0001 : 0
    const c = await read($, choice)
    const own = await read($, mine)
    const m = await read($, marks)
    const v = await read($, view)

    const icon = (name: IconName, width = 18, height = 28, color = MID) =>
      Svg ? <Box flexShrink={0}><Svg source={iconSvg(name, width, height, color)} alt="" width={width} height={height} /></Box> : null
    const press = (key: string, label: string, onPress: () => unknown, name: IconName, doing = '', look: 'primary' | 'plain' | 'quiet' = 'plain') => {
      const isDoing = doing !== '' && v.busy === doing
      const text = isDoing ? `${doing}…` : label
      const run = async () => { await onPress() }
      if (!isDesktop || !Svg) return <Button key={key} label={text} onPress={run} {...(look === 'primary' ? { variant: 'primary' as const } : {})} />
      return (
        <Box flexShrink={0}>
          <Button key={key} plain label={label} onPress={run}>
            <Box key={`edge:${key}`} flexDirection="row" alignItems="center" gap={0.5} paddingLeft="xs" paddingRight="md" paddingY={0}
              borderStyle="single" borderColor={look === 'primary' ? 'suggestion' : look === 'quiet' ? CLEAR : EDGE}
              backgroundColor={look === 'quiet' ? CLEAR : RAISED} hover={{ borderColor: look === 'primary' ? 'suggestion' : EDGE_LIT }}>
              {icon(isDoing ? 'busy' : name, 18, 26)}
              <Text wrap="truncate-end" dimColor={v.busy !== '' && !isDoing}>{text}</Text>
            </Box>
          </Button>
        </Box>
      )
    }
    const menuRow = (key: string, name: IconName, label: string, onPress: () => unknown) => (
      <Button key={key} plain label={label} onPress={async () => { await onPress() }}>
        <Box flexDirection="row" alignItems="center" gap="xs" {...(isDesktop ? { paddingLeft: 0.5, paddingRight: 'md' as const } : {})}>{icon(name)}<Text>{label}</Text></Box>
      </Button>
    )
    const problem = (at: string) => v.error !== '' && v.errorAt === at && (
      <Box key={`error:${at}`} flexDirection="row" alignItems="flex-start" gap="xs">
        {icon('alert', 18, 20, RED)}
        <Box flexGrow={1} flexShrink={1} minWidth={0}><Text color="error">{v.error}</Text></Box>
      </Box>
    )

    const form = (key: string, title: string, status: string, field: RenderChildren, actions: RenderChildren, out: RenderChildren, at: string) => (
      <Box key={key} flexDirection="column" gap="xs">
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap="xs">
          <Text weight="semibold" wrap="truncate-end">{title}</Text>
          {status !== '' && <Text dimColor size="footnote">{status}</Text>}
        </Box>
        {field}
        <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" gap="xs">
          <Box flexDirection="row" flexWrap="wrap" gap="xs">{actions}</Box>
          {out}
        </Box>
        {problem(at)}
      </Box>
    )

    // A quiet action shows while the pointer is on its card. Touch screens always show it.
    const onHover = (inside: RenderChildren) => <Box flexShrink={0} display="none" hover={{ display: 'flex' }}>{inside}</Box>

    // ---- Cards, as many to a row as fit.
    const room = e.props.bodyColumns * 8
    const across = Svg ? Math.max(1, Math.min(6, Math.floor((room + GAP) / (CARD + GAP)))) : 1
    const isUsed = (id: string) => (c.isPaired ? id === c.light || id === c.dark : id === c.one)
    const card = (look: Look | null, onPress: () => unknown, key: string, isKept = false) => {
      const id = look?.id ?? NORMAL
      const name = look?.name ?? 'Default'
      const note = look?.note ?? 'Claude’s own colors'
      const used = isUsed(id)
      const isStarred = m.favorites.includes(id)
      const star = (
        <Button key={`star:${id}`} plain label={isStarred ? `Remove ${name} from favorites` : `Add ${name} to favorites`} onPress={async () => { await toggleFavorite($, id) }}>
          {Svg ? <Box>{icon(isStarred ? 'starred' : 'star', 26, 24)}</Box> : <Text>{isStarred ? '★' : '☆'}</Text>}
        </Button>
      )
      const more = (
        <Button key={`more:${id}`} plain label={`More for ${name}`} onPress={async () => { await set($, { menu: v.menu === id ? '' : id, isSure: false, edit: null }) }}>
          {Svg ? <Box>{icon('more', 26, 24)}</Box> : <Text>⋯</Text>}
        </Button>
      )
      return (
        <Box key={`card:${key}`} flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} width={1} position="relative">
          <Button key={key} plain label={used ? `${name}, in use` : name} onPress={async () => { await onPress() }}>
            <Box flexDirection="column" gap={NONE}>
              {Svg && <Svg source={preview(look, 640, used)} alt="" />}
              <Box flexDirection="column" gap={NONE} {...(isDesktop ? { paddingLeft: 0.5, paddingRight: isKept ? 28 / COLUMN : 0.5, paddingTop: 'xs' as const, paddingBottom: 'xs' as const } : {})}>
                <Text wrap="truncate-end" weight={used ? 'semibold' : 'medium'}>{!Svg && used ? `✓ ${name}` : name}</Text>
                <Text wrap="truncate-end" dimColor size="footnote">{note}</Text>
              </Box>
            </Box>
          </Button>
          {isKept && look && (isDesktop && Svg ? (
            <Box position="absolute" bottom={ACTIONS_UP} right={0} flexDirection="column" gap={NONE}>
              {isStarred ? star : onHover(star)}
              {v.menu === id ? more : <Box position="relative">{icon('blank', 26, 24)}<Box position="absolute" top={0} right={0}>{onHover(more)}</Box></Box>}
            </Box>
          ) : <Box flexDirection="row" gap="xs">{star}{more}</Box>)}
        </Box>
      )
    }
    type Entry = { id: string; draw: RenderChildren; after?: RenderChildren }
    const grid = (entries: Entry[]) => {
      const rows: Entry[][] = []
      for (let i = 0; i < entries.length; i += across) rows.push(entries.slice(i, i + across))
      return rows.map(row => (
        <Box key={`row:${row[0]?.id}`} flexDirection="column" gap="xs">
          <Box flexDirection="row" gap={GAP / COLUMN}>
            {row.map(x => x.draw)}
            {Array.from({ length: across - row.length }, (_, i) => <Box key={`space:${row[0]?.id}:${i}`} flexGrow={1} flexShrink={1} width={1} />)}
          </Box>
          {row.map(x => x.after)}
        </Box>
      ))
    }
    const entry = (l: Look): Entry => {
      const isOwn = own.some(x => x.id === l.id)
      const isHidden = m.hidden.includes(l.id)
      const edit = v.edit?.id === l.id ? v.edit : null
      return {
      id: l.id,
      draw: card(l, () => pick($, l.id), `use:${l.id}`, true),
      after: [
        !edit && problem(l.id),
        v.menu === l.id && edit && form(
          `edit:${l.id}`, `Edit ${l.name}`, edit.was ? 'Changed' : '',
          <Input key={`tune-${l.id}-${v.draftId}`} rows={3} autoFocus placeholder={edit.was ? 'Anything else?' : 'What should change? Like “a warmer accent”.'}
            onInput={t => { wished = t }} onSubmit={async t => { wished = t; await tune($, l.id, t) }} />,
          [
            edit.was && press(`done:${l.id}`, 'Keep', () => endEdit($), 'on', '', 'primary'),
            press(`tune:${l.id}`, 'Change it', () => tune($, l.id, wished), 'spark', 'Changing', edit.was ? 'plain' : 'primary'),
          ],
          edit.was
            ? press(`undo:${l.id}`, 'Undo', () => undoEdit($), 'undo', '', 'quiet')
            : press(`cancel:${l.id}`, 'Cancel', () => endEdit($), 'close', '', 'quiet'),
          l.id,
        ),
        v.menu === l.id && !edit && (
          <Box key={`menu:${l.id}`} flexDirection="column" gap={NONE} paddingX="xs" paddingY="xs" borderStyle="round" borderColor={LINE} backgroundColor={PANEL}>
            {isOwn && !v.isSure && menuRow(`edit:${l.id}`, 'edit', `Edit ${l.name}`, () => { wished = ''; return startEdit($, l.id) })}
            {menuRow(`share:${l.id}`, 'copy', `Copy ${l.name} to share`, async () => {
              const r = await $.ui.copy({ text: shared(l), surface: e.surface })
              if (r.isCopied) $.ui.toast('Copied. Paste it into Swatchbook’s add field to use it elsewhere.')
              await set($, { menu: '' })
            })}
            {!isOwn && menuRow(`hide:${l.id}`, isHidden ? 'show' : 'hide', isHidden ? `Show ${l.name} again` : `Hide ${l.name}`, () => toggleHidden($, l.id))}
            {isOwn && !v.isSure && menuRow(`ask:${l.id}`, 'trash', `Delete ${l.name}`, () => set($, { isSure: true }))}
            {isOwn && v.isSure && (
              <Box flexDirection="column" gap="xs" {...(isDesktop ? { paddingX: 0.5, paddingTop: 'xs' as const } : {})}>
                <Text>Delete {l.name}? You can’t undo this.</Text>
                <Box flexDirection="row" gap="xs">
                  {press(`forget:${l.id}`, 'Delete', () => forget($, l.id), 'trash')}
                  {press(`keep:${l.id}`, 'Keep it', () => set($, { menu: '', isSure: false }), 'close')}
                </Box>
              </Box>
            )}
          </Box>
        ),
      ],
      }
    }
    const q = v.find.trim().toLowerCase()
    const matches = (l: Look) => q === '' || `${l.name} ${l.note} ${l.mode}`.toLowerCase().includes(q)
    const section = (title: string, looks: Look[]) => looks.length > 0 && (
      <Box key={`section:${title}`} flexDirection="column" gap="sm">
        <Text weight="semibold">{title}<Text dimColor size="footnote" tabular>{`  ${looks.length}`}</Text></Text>
        {grid(looks.map(entry))}
      </Box>
    )
    const all = [...own, ...COLLECTION]
    const favorites = m.favorites.map(id => all.find(l => l.id === id)).filter((l): l is Look => l !== undefined && matches(l))
    const rest = (looks: Look[]) => looks.filter(l => matches(l) && !m.favorites.includes(l.id) && !m.hidden.includes(l.id))
    const [mineShown, dark, light] = [rest(own), rest(COLLECTION.filter(l => l.mode === 'dark')), rest(COLLECTION.filter(l => l.mode === 'light'))]
    const hidden = COLLECTION.filter(l => m.hidden.includes(l.id) && matches(l))
    const isAnyShown = [favorites, mineShown, dark, light, hidden].some(x => x.length > 0)

    const pairButton = (
      <Box flexShrink={0}>
        <Button key="pair" plain label={c.isPaired ? 'Stop following light and dark mode' : 'Follow light and dark mode'} onPress={async () => { await togglePair($) }}>
          <Box flexDirection="row" alignItems="center" gap="xs" {...(isDesktop ? { paddingLeft: 0.5, paddingRight: 'xs' as const } : {})}>
            {icon(c.isPaired ? 'on' : 'off')}
            <Text size="footnote">{!Svg && c.isPaired ? '✓ ' : ''}Follow light and dark</Text>
          </Box>
        </Button>
      </Box>
    )
    const addCard = (
      <Box key="card:add" flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} width={1}>
        <Button key="add" plain label="Add your own theme" onPress={async () => { typed = ''; await set($, { isAdding: true, error: '', errorAt: '', draftId: v.draftId + 1 }) }}>
          <Box flexDirection="column" gap={NONE}>
            {Svg && <Svg source={ADD} alt="" />}
            <Box flexDirection="column" gap={NONE} {...(isDesktop ? { paddingX: 0.5, paddingTop: 'xs' as const, paddingBottom: 'xs' as const } : {})}>
              <Text wrap="truncate-end" weight="medium">{Svg ? 'Your own' : '+ Your own'}</Text>
              <Text wrap="truncate-end" dimColor size="footnote">Describe, paste or import</Text>
            </Box>
          </Box>
        </Button>
      </Box>
    )

    const adding = v.isAdding && (
      <Box key="adding" flexDirection="column" gap="lg">
        {form(
          'new', 'New theme', '',
          <Input key={`wish-${v.draftId}`} rows={3} autoFocus placeholder="Describe it, like “rain on slate roofs” or “this, but warmer”. Or paste a VS Code theme."
            onInput={t => { typed = t }} onSubmit={async t => { typed = t; await add($, t) }} />,
          [
            press('make', 'Make theme', () => add($, typed), 'spark', 'Making', 'primary'),
            press('look', 'From VS Code', () => lookForThemes($), 'editor', 'Looking'),
          ],
          press('close-add', 'Close', () => set($, { isAdding: false, found: null, error: '', errorAt: '' }), 'close', '', 'quiet'),
          'add',
        )}
        {v.found && (v.found.length === 0
          ? <Text dimColor>No themes found. Install one in VS Code, Cursor or Windsurf, then look again.</Text>
          : (
            <Box flexDirection="column" gap="sm">
              <Text weight="semibold">On this computer<Text dimColor size="footnote" tabular>{`  ${v.found.length}`}</Text></Text>
              {grid(v.found.map(f => ({ id: f.look.id, draw: card(f.look, () => keepFound($, f), `keep:${f.look.id}`) })))}
            </Box>
          ))}
      </Box>
    )

    return ready(
      <Box flexDirection="column" gap="lg">
        <Box flexDirection="column" gap="sm">
          <Box flexDirection="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap="xs">
            <Box flexDirection="column"><Input key="find" placeholder="Find a theme" value={v.find} onInput={t => set($, { find: t })} onSubmit={t => set($, { find: t })} /></Box>
            {pairButton}
          </Box>
          {c.isPaired && <Text dimColor size="footnote">Pick one light theme and one dark theme. The app switches between them.</Text>}
          {problem('pair')}
        </Box>
        {adding}
        {!(v.isAdding && v.found) && (
          <Box flexDirection="column" gap="lg">
            {section('Favorites', favorites)}
            {section('Yours', mineShown)}
            {q === '' && grid([{ id: NORMAL, draw: card(null, () => pick($, NORMAL), `use:${NORMAL}`), after: problem(NORMAL) }, ...(v.isAdding ? [] : [{ id: 'add', draw: addCard }])])}
            {section('Dark', dark)}
            {section('Light', light)}
            {hidden.length > 0 && (
              <Box key="hidden" flexDirection="column" gap="sm">
                <Box flexDirection="column" alignItems="flex-start" {...(isDesktop ? { marginLeft: -0.5 } : {})}>
                  <Button key="toggle:hidden" plain label={v.isHiddenOpen ? 'Close hidden themes' : 'Show hidden themes'} onPress={async () => { await set($, { isHiddenOpen: !v.isHiddenOpen }) }}>
                    <Box flexDirection="row" alignItems="center" gap={0.5} {...(isDesktop ? { paddingRight: 'sm' as const } : {})}>
                      {icon(v.isHiddenOpen ? 'down' : 'right')}
                      <Text weight="semibold">Hidden<Text dimColor size="footnote" tabular>{`  ${hidden.length}`}</Text></Text>
                    </Box>
                  </Button>
                </Box>
                {(v.isHiddenOpen || q !== '') && grid(hidden.map(entry))}
              </Box>
            )}
            {q !== '' && !isAnyShown && <Text dimColor>No theme matches. Add one of your own.</Text>}
          </Box>
        )}
        {!isDesktop && <Text dimColor size="footnote">Themes show in the Claude desktop app.</Text>}
      </Box>,
      e.surface, Box, REACH,
    )
  })
}
