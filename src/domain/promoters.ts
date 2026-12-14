import { htmlToText } from '../lib/text'
import { ALIAS, GENRES } from './genres'

// Perfis do Instagram citados na descrição de um evento (@perfil ou link instagram.com/perfil), com
// o papel de cada um deduzido do texto em volta, e frases de organização ("Organização: WCS
// Portugal"). O calendário não tem campo de responsável; o `creator` do Google é quem cadastrou o
// evento, não quem o promove.
//
// Convenção do calendário: o responsável vem numa linha "Mais info: @perfil". Os outros @ aparecem
// no meio do texto e são DJs ("🎧 DJ Oksi @ksuh_oh"), professores ("10:30–11:30 | Foundations —
// Sofi Sartori @sofiaylosdinos", "Workshop … com @dcasty"), locais ("arrives at @copoalto") ou
// outros (parceiros, contatos: "Envia DM para @…").

export const ROLES = ['promoter', 'dj', 'teacher', 'venue', 'other'] as const
export type Role = (typeof ROLES)[number]

type Mention = { handle: string; role: Role }

/** Pessoa citada só pelo nome, sem @ ("🎶 DJ Duarte Ferreira – Pista Salsa", "Professores: Marta, Xénia"). */
type NamedMention = { name: string; role: Role }

export type EventPromoters = {
  /** Perfis citados, em minúsculas, sem repetição, na ordem em que aparecem, com o papel no evento. */
  mentions: Mention[]
  /** Pessoas citadas só pelo nome (sem @), sem repetição, na ordem do texto. */
  named: NamedMention[]
  /** Texto de "Organização: …" / "Organized by …", quando houver. */
  organizedBy?: string
}

// @perfil: letras, números, "_" e "." (sem "." no fim). Não pega e-mails (letra antes do @).
const HANDLE = /(?<![\p{L}\p{N}_.@/])@([a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?)/giu

// instagram.com/perfil (sem caminhos de post, reel, stories…).
const INSTAGRAM_URL = /instagram\.com\/([a-z0-9_.]+)/gi
const NOT_PROFILES = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv', 'accounts', 's', 'share'])

const ORGANIZED_BY =
  /(?:organiza[cç][aã]o(?:\s+d[aeo]s?(?!\p{L}))?|organization|organizad[oa]s?\s+(?:por|pel[oa]s?)|organi[sz]ed\s+by|hosted\s+by)\s*:?\s*([^\n]{2,80})/iu

// Cabeçalho do bloco de responsáveis: "Mais info:" seguido, na mesma linha ou nas de baixo, de @perfis
// e links (ver `promoterBlocks`).
const PROMOTER_HEADER = /(?:^|\n)\s*(?:\+\s*)?(?:mais\s+info(?:rma[cç][oõ]es)?|more\s+info|info)\s*:/giu
const PROMOTER_LINE = /^\s*(?:\+\s*)?(?:mais\s+info(?:rma[cç][oõ]es)?|more\s+info|info)\s*:/iu
// Linha só com @perfis e links.
const ONLY_HANDLES = /^(?:\s*(?:@[\p{L}\p{N}_.]+|https?:\/\/\S+)\s*)+$/u

// Papel pelo texto da linha antes do @ (ver `roleOf`).
// "DJ Oksi @…", "DJs convidados … @a @b @c" (a dica vale para a sequência de @ que vem depois).
const DJ_BEFORE = /(?<!\p{L})(?:dj'?s?|djay|deejay|music\s+by|m[uú]sica\s+(?:por|com))(?!\p{L})[^@\n]{0,60}(?:@[\p{L}\p{N}_.]+\s*)*$/iu
const DJ_HANDLE = /(?:^|[._])dj|^djay/i
const VENUE_BEFORE = /(?:(?<!\p{L})(?:at|in|em|no|na|junto\s+ao?|where|onde|local|venue)\s*[:\-–—]?\s*|venue\b[^@]{0,40})$/iu
const TEACHER_LINE =
  /workshop|(?<!\p{L})aulas?(?!\p{L})|(?<!\p{L})class(?:es)?(?!\p{L})|foundations|professor|teacher|lesson|instrutor|bootcamp|curso|course|\d{1,2}[:h]\d{2}\s*[–-]\s*\d{1,2}[:h]\d{2}\s*\|/iu

// Pessoas citadas só pelo nome, sem @ (ver `namedPeople`).
// Palavras que não fazem parte do nome: "Com DJ X", "Por DJ X", "DJ X Pista Salsa".
const NOT_NAME = new Set([
  'com',
  'with',
  'e',
  'and',
  'por',
  'by',
  'pista',
  'sala',
  'live',
  'ao',
  'vivo',
  'set',
  'o',
  'a',
  'os',
  'as',
  'no',
  'na',
  'em',
  'at',
  'feat',
  'ft',
  // Quando, não nome: "Hoje DJ Tanya", "Tonight DJ X".
  'hoje',
  'amanhã',
  'amanha',
  'today',
  'tonight',
  'tomorrow',
])
// Função, não nome: "Resident DJ", "Guest DJ", "DJ: X and Guests", "DJ: Playlist TNIA".
const DJ_FUNCTION = new Set([
  'resident',
  'residente',
  'residentes',
  'guest',
  'guests',
  'convidado',
  'convidada',
  'convidados',
  'special',
  'playlist',
])
// Estilos e palavras de programação: não são nome ("DJ Dani Bahamondes Salsa", "DJs: Salsa, Bachata",
// "Performance", "Tudo", "PM").
const NOT_A_PERSON = new Set([
  // Palavras dos estilos e grafias com 3 letras ou mais (sem "de", "&": "Samba de Gafieira & Vários").
  ...[...GENRES, ...Object.keys(ALIAS)].flatMap((genre) =>
    genre
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => /^\p{L}{3,}$/u.test(word) && !['dos', 'das', 'des'].includes(word)),
  ),
  'latin',
  'latino',
  'latina',
  'performance',
  'performances',
  'show',
  'workshop',
  'workshops',
  'aula',
  'aulas',
  'class',
  'classes',
  'festa',
  'party',
  'social',
  'tudo',
  'todos',
  'all',
  'pm',
  'am',
  'tba',
  'tbc',
  'styles',
  'estilos',
  'baile',
  'nosso',
  'nossa',
  'mestre',
  'session',
  'spotify',
  'rock',
  'vinyl',
  'line',
  'lineup',
  'trio',
  'world',
  'especial',
  'special',
  'our',
  'the',
  'having',
  'wonderful',
  'maravilhoso',
  'maravilhosa',
  'convidamos',
  'convidado',
  'convidada',
  'guest',
  'resident',
  'residente',
  'dia',
  'pausa',
  'pausas',
  'nao',
  'não',
])
// "Nuno Melo — Resident DJ": o nome antes do travessão, a função depois.
const NAME_THEN_FUNCTION =
  /^[^\p{L}\n]*((?:[\p{Lu}][\p{L}'’.]*[ \t]+){0,3}[\p{Lu}][\p{L}'’.]*)[ \t]*[—–-][ \t]*(?:resident|residente|guest|convidad[oa]|special)?[ \t]*DJ\b/iu
const isNameWord = (word: string) =>
  /^[\p{Lu}][\p{L}'’.]*$/u.test(word) &&
  !NOT_NAME.has(word.toLowerCase()) &&
  !DJ_FUNCTION.has(word.toLowerCase()) &&
  !NOT_A_PERSON.has(word.toLowerCase())
const isDj = (word: string) => /^D[Jj]$/.test(word)
// Linha de lista: "DJs: A, B e C", "Professores: Marta, Xénia, Edu & Brave" (emoji ou marcador antes, tudo bem).
const LIST_LINE = /^[^\p{L}\n]*(djs?|deejays?|professor(?:es|as?)?|teachers?|instrutor(?:es|as?)?|instructors?)\s*:\s*(.+)$/iu
const LIST_ROLE = (label: string): Role => (/^d/i.test(label) ? 'dj' : 'teacher')

/** Pessoa citada só pelo nome, com a posição no texto. */
export type NamedSpan = NamedMention & { start: number; end: number }

/**
 * Pessoas citadas só pelo nome num texto, linha a linha:
 * - DJ: palavras com maiúscula em volta de "DJ" ("🎶 DJ Duarte Ferreira – Pista Salsa" → Duarte Ferreira,
 *   "Ray DJ Music" → Ray DJ Music), até um separador (–, |, vírgula…) ou uma palavra minúscula;
 * - listas: "DJs: A, B e C" e "Professores: Marta, Xénia, Edu & Brave" (dupla com "&" fica junta).
 * Quem vem seguido de @ fica de fora ("DJ Oksi @ksuh_oh" e "DJ Ray (@raydjmusic)": o perfil já diz quem é; o
 * nome é só o rótulo dele).
 */
export function namedPeople(text: string): NamedSpan[] {
  const found: NamedSpan[] = []
  let offset = 0
  for (const line of text.split('\n')) {
    const list = line.match(LIST_LINE)
    if (list) {
      const role = LIST_ROLE(list[1])
      let from = line.length - list[2].length
      for (const item of list[2].split(/,|;|\s+e\s+|\s+and\s+/)) {
        const at = line.indexOf(item, from)
        from = at + item.length
        const name = item.trim().replace(/[.!]+$/, '')
        const words = name.split(/\s+/)
        if (!name || name.includes('@') || /\d/.test(name) || words.length > 4 || !/^\p{Lu}/u.test(name)) continue
        if (DJ_FUNCTION.has(words[0].toLowerCase())) continue
        if (words.some((word) => NOT_A_PERSON.has(word.toLowerCase()))) continue
        const start = offset + at + item.indexOf(name)
        found.push({ name, role, start, end: start + name.length })
      }
    } else if (line.match(NAME_THEN_FUNCTION)) {
      const name = line.match(NAME_THEN_FUNCTION)?.[1] ?? ''
      const start = offset + line.indexOf(name)
      found.push({ name, role: 'dj', start, end: start + name.length })
    } else {
      const tokens = [...line.matchAll(/\S+/g)].map((match) => ({ text: match[0], at: match.index }))
      for (let i = 0; i < tokens.length; i++) {
        if (!isDj(tokens[i].text)) continue
        let first = i
        while (first > 0 && i - first < 3 && isNameWord(tokens[first - 1].text)) first--
        let last = i
        let lastText = tokens[i].text
        for (let k = i + 1; k < tokens.length && k - i <= 4; k++) {
          const core = tokens[k].text.replace(/[,;:.!?)]+$/, '')
          if (!isNameWord(core)) break
          last = k
          lastText = core
          if (core !== tokens[k].text) break
        }
        const words = tokens.slice(first, last + 1).map((token) => token.text)
        words[words.length - 1] = lastText
        const nameWords = first === i ? words.slice(1) : words
        if (nameWords.length === 0) continue
        const end = tokens[last].at + lastText.length
        if (/^\s*@/.test(line.slice(end))) continue
        found.push({ name: nameWords.join(' '), role: 'dj', start: offset + tokens[first].at, end: offset + end })
        i = last
      }
    }
    offset += line.length + 1
  }
  // Nome com estilo ou palavra de programação em qualquer caminho ("Cuban Salsa Party", "PM — DJ"), de uma
  // letra só, que começa ou termina em DJ ("Especial DJ", "Dj Ray Music": no meio vale, "Ray DJ Music"), que
  // termina num conector ("Cabelinho dos") ou com palavras grudadas ("KazukutaPassada"): não é pessoa.
  return found.filter(({ name, end }) => {
    if (/^\s*\(\s*@/.test(text.slice(end))) return false
    const words = name
      .toLowerCase()
      .split(/[\s&]+/)
      .filter(Boolean)
    return (
      /\p{L}.*\p{L}/u.test(name) &&
      !words.some((word) => NOT_A_PERSON.has(word.replace(/[()"]/g, ''))) &&
      !/^djs?$/.test(words[0]) &&
      !/^djs?$/.test(words[words.length - 1]) &&
      !['de', 'da', 'do', 'dos', 'das', 'e'].includes(words[words.length - 1]) &&
      !/\p{Ll}\p{Lu}/u.test(name)
    )
  })
}

/** Papel de uma menção pelo texto da mesma linha antes dela. */
export function roleOf(handle: string, lineBefore: string): Role {
  if (PROMOTER_LINE.test(lineBefore)) return 'promoter'
  if (DJ_BEFORE.test(lineBefore) || DJ_HANDLE.test(handle)) return 'dj'
  if (VENUE_BEFORE.test(lineBefore)) return 'venue'
  if (TEACHER_LINE.test(lineBefore)) return 'teacher'
  return 'other'
}

/**
 * Trechos [início, fim) do texto com os responsáveis: depois de cada "Mais info:", o resto da linha e
 * as linhas seguintes que só têm @perfis ou links (pulando linhas em branco antes delas), até a
 * primeira linha que não é assim. Ex.: "Mais info: \n@salsaconsol\n@almacalena.lisboa\n\nTexto…".
 */
function promoterBlocks(text: string): [number, number][] {
  const blocks: [number, number][] = []
  for (const header of text.matchAll(PROMOTER_HEADER)) {
    const start = (header.index ?? 0) + header[0].length
    let end = start
    let seen = false
    let position = start
    for (const line of text.slice(start).split('\n')) {
      const next = position + line.length + 1
      if (line.trim() === '') {
        if (seen) break
      } else if (ONLY_HANDLES.test(line)) {
        seen = true
        end = next
      } else break
      position = next
    }
    blocks.push([start, end])
  }
  return blocks
}

export function extractPromoters(description: string | undefined): EventPromoters {
  if (!description) return { mentions: [], named: [] }
  const text = htmlToText(description, { keepLinks: true, normalize: true, tagSeparator: ' ' })
  // Na ordem do texto: @perfil e links misturados.
  const found = [
    ...[...text.matchAll(HANDLE)].map((match) => ({ at: match.index ?? 0, handle: match[1] })),
    ...[...text.matchAll(INSTAGRAM_URL)]
      .filter((match) => !NOT_PROFILES.has(match[1].toLowerCase()))
      .map((match) => ({ at: match.index ?? 0, handle: match[1].replace(/\.+$/, '') })),
  ].sort((a, b) => a.at - b.at)

  const blocks = promoterBlocks(text)
  const mentions = new Map<string, Role>()
  // Listas de @ ("DJs convidados:\n@a @b\n@c"): numa linha que só tem @, o contexto é a linha de cima,
  // e cada @ seguinte na mesma linha herda o papel do anterior.
  let previous: { role: Role; lineStart: number } | undefined
  for (const { at, handle } of found) {
    const key = handle.toLowerCase()
    const lineStart = text.lastIndexOf('\n', at - 1) + 1
    const lineBefore = text.slice(lineStart, at)
    const onlyHandlesBefore = /^\s*(?:@[\p{L}\p{N}_.]+\s*)*$/u.test(lineBefore)
    const previousLine = lineStart > 0 ? text.slice(text.lastIndexOf('\n', lineStart - 2) + 1, lineStart - 1) : ''
    let role: Role
    if (blocks.some(([start, end]) => at >= start && at < end)) role = 'promoter'
    else if (onlyHandlesBefore && lineBefore.trim() && previous?.lineStart === lineStart) role = previous.role
    else if (onlyHandlesBefore && !lineBefore.trim()) {
      const fromAbove = roleOf(key, `${previousLine} `)
      role =
        fromAbove === 'other' &&
        previous &&
        previous.lineStart < lineStart &&
        previous.lineStart >= text.lastIndexOf('\n', lineStart - 2) + 1
          ? previous.role
          : fromAbove
    } else role = roleOf(key, lineBefore)
    previous = { role, lineStart }
    // Citado duas vezes no mesmo evento: "promotor" vale mais que os outros papéis.
    if (!mentions.has(key) || role === 'promoter') mentions.set(key, role)
  }

  const organizedBy = text
    .match(ORGANIZED_BY)?.[1]
    .trim()
    .replace(/[.!]+$/, '')
  const named = new Map<string, NamedMention>()
  for (const { name, role } of namedPeople(text)) if (!named.has(name.toLowerCase())) named.set(name.toLowerCase(), { name, role })
  return {
    mentions: [...mentions].map(([handle, role]) => ({ handle, role })),
    named: [...named.values()],
    ...(organizedBy ? { organizedBy } : {}),
  }
}
