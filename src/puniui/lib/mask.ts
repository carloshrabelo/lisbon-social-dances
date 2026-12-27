/**
 * Input masks: a pattern such as "(99) 99999-9999" where `9` takes a digit, `A` a letter and `*` a letter or a digit.
 * Every other character is a literal that the mask writes itself; `\` before a token makes it a literal too. A mask can
 * also be a function that picks the pattern from the raw text typed so far, e.g. a phone that grows a digit.
 */
export type Mask = string | ((raw: string) => string)

type Slot = { token: '9' | 'A' | '*' } | { literal: string }

const TOKENS = new Set(['9', 'A', '*'])
const accepts = (token: '9' | 'A' | '*', char: string) =>
  token === '9' ? /\d/.test(char) : token === 'A' ? /\p{L}/u.test(char) : /[\p{L}\d]/u.test(char)

function parse(pattern: string): Slot[] {
  const slots: Slot[] = []
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]
    if (char === '\\' && i + 1 < pattern.length) slots.push({ literal: pattern[++i] })
    else if (TOKENS.has(char)) slots.push({ token: char as '9' | 'A' | '*' })
    else slots.push({ literal: char })
  }
  return slots
}

const resolve = (mask: Mask, raw: string) => parse(typeof mask === 'function' ? mask(raw) : mask)

/** True when the mask only takes digits, so a phone shows its number keypad. */
export function isNumericMask(mask: Mask) {
  if (typeof mask === 'function') return resolve(mask, '').every((slot) => 'literal' in slot || slot.token === '9')
  return parse(mask).every((slot) => 'literal' in slot || slot.token === '9')
}

/**
 * The characters of `text` that fill the mask's slots, in order: what the user typed without the literals. A character
 * that a slot does not take is skipped, so "+351 912" and "912" give the same digits for a digit mask.
 */
export function unmask(mask: Mask, text: string): string {
  let raw = ''
  let at = 0 // position in the pattern
  for (const char of text) {
    // The pattern can depend on the raw text, so it is resolved again as the text grows.
    const slots = resolve(mask, raw)
    // A literal of the pattern typed or pasted in its place is the mask's own text, not data.
    while (at < slots.length && 'literal' in slots[at]) {
      const literal = (slots[at] as { literal: string }).literal
      at++
      if (literal === char) break
    }
    const slot = slots[at - 1]
    if (slot && 'literal' in slot && slot.literal === char) continue
    if (at >= slots.length) break
    const token = (slots[at] as { token: '9' | 'A' | '*' }).token
    if (accepts(token, char)) {
      raw += char
      at++
    }
  }
  return raw
}

/**
 * Writes `raw` into the mask: literals go between the characters, and a literal at the end only shows once the next
 * slot has a character ("(12) 3" rather than "(12) 3____"). Characters past the last slot are dropped.
 */
export function formatMasked(mask: Mask, raw: string): string {
  const slots = resolve(mask, raw)
  let out = ''
  let pending = ''
  let used = 0
  for (const slot of slots) {
    if (used >= raw.length) break
    if ('literal' in slot) {
      pending += slot.literal
      continue
    }
    if (!accepts(slot.token, raw[used])) break
    out += pending + raw[used++]
    pending = ''
  }
  return out
}

/** Where the caret goes in `formatted` so that `rawBefore` characters of the raw text are before it. */
export function caretAfter(mask: Mask, formatted: string, rawBefore: number): number {
  if (rawBefore <= 0) {
    // Before any character, but after the literals that start the pattern, e.g. after "(".
    const slots = resolve(mask, '')
    let lead = 0
    while (lead < slots.length && 'literal' in slots[lead] && lead < formatted.length) lead++
    return lead
  }
  let seen = 0
  const raw = unmask(mask, formatted)
  const slots = resolve(mask, raw)
  for (let i = 0, pos = 0; i < slots.length && pos < formatted.length; i++, pos++) {
    if ('token' in slots[i] && ++seen === rawBefore) return pos + 1
  }
  return formatted.length
}

/**
 * Applies the mask to an edit: `text` is the input's value after the browser made the change and `caret` where the
 * caret is. When a deletion only removed a literal ("-"), the character before it goes instead, so Backspace never
 * gets stuck behind a literal.
 */
export function applyMaskedEdit(
  mask: Mask,
  previous: string,
  text: string,
  caret: number,
  deletingBackward: boolean,
): { value: string; raw: string; caret: number } {
  let raw = unmask(mask, text)
  let rawBefore = unmask(mask, text.slice(0, caret)).length
  if (deletingBackward && raw === unmask(mask, previous) && rawBefore > 0) {
    raw = raw.slice(0, rawBefore - 1) + raw.slice(rawBefore)
    rawBefore -= 1
  }
  const value = formatMasked(mask, raw)
  return { value, raw, caret: caretAfter(mask, value, rawBefore) }
}
