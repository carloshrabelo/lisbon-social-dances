import { useEffect } from 'react'
import { useLatest } from './use-latest'

export type UseHotkeyOptions = {
  enabled?: boolean
  /** Also fires while typing in a field, textarea or editable element. Default: false. */
  enableInFields?: boolean
  /** Stops the browser's own action for the shortcut, e.g. Save on mod+s. Default: true. */
  preventDefault?: boolean
}

type Parsed = { key: string; mod: boolean; ctrl: boolean; meta: boolean; alt: boolean; shift: boolean }

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

function parse(combo: string): Parsed {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
  const key = parts.pop() ?? ''
  return {
    key: key === 'space' ? ' ' : key === 'esc' ? 'escape' : key,
    mod: parts.includes('mod'),
    ctrl: parts.includes('ctrl'),
    meta: parts.includes('meta') || parts.includes('cmd'),
    alt: parts.includes('alt') || parts.includes('option'),
    shift: parts.includes('shift'),
  }
}

function matches(event: KeyboardEvent, combo: Parsed) {
  const mac = isMac()
  const ctrl = combo.ctrl || (combo.mod && !mac)
  const meta = combo.meta || (combo.mod && mac)
  // `code` keeps letters right on other keyboard layouts and with Alt held (Option+S gives "ß" on a Mac).
  const key = event.key.toLowerCase()
  const fromCode = event.code.startsWith('Key')
    ? event.code.slice(3).toLowerCase()
    : event.code.startsWith('Digit')
      ? event.code.slice(5)
      : null
  return (
    (key === combo.key || fromCode === combo.key) &&
    event.ctrlKey === ctrl &&
    event.metaKey === meta &&
    event.altKey === combo.alt &&
    event.shiftKey === combo.shift
  )
}

function inField(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

/** How a shortcut reads on this computer, e.g. `'mod+k'` is "⌘K" on a Mac and "Ctrl+K" elsewhere. */
export function formatHotkey(combo: string) {
  const mac = isMac()
  const { key, mod, ctrl, meta, alt, shift } = parse(combo)
  const names = [
    (ctrl || (mod && !mac)) && (mac ? '⌃' : 'Ctrl'),
    alt && (mac ? '⌥' : 'Alt'),
    shift && (mac ? '⇧' : 'Shift'),
    (meta || (mod && mac)) && (mac ? '⌘' : 'Win'),
    key === ' ' ? 'Space' : key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1),
  ].filter(Boolean)
  return names.join(mac ? '' : '+')
}

/**
 * Runs `callback` when a keyboard shortcut is pressed anywhere on the page. `keys` is a combo like `'mod+k'`
 * (Cmd on a Mac, Ctrl elsewhere), `'shift+?'`, `'escape'`, or a list of them.
 */
export function useHotkey(
  keys: string | readonly string[],
  callback: (event: KeyboardEvent) => void,
  { enabled = true, enableInFields = false, preventDefault = true }: UseHotkeyOptions = {},
) {
  const latest = useLatest(callback)
  const signature = typeof keys === 'string' ? keys : keys.join(',')
  useEffect(() => {
    if (!enabled) return
    const combos = signature.split(',').map(parse)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || (!enableInFields && inField(event.target))) return
      if (!combos.some((combo) => matches(event, combo))) return
      if (preventDefault) event.preventDefault()
      latest.current(event)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [signature, enabled, enableInFields, preventDefault, latest])
}
