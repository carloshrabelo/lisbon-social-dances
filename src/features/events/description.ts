import DOMPurify from 'dompurify'
import { genreColorClasses } from '../../components/ui/genreColors'
import { type SocialIconKind, socialIcon } from '../../components/ui/socialIcons'
import { genreSpansInText } from '../../domain/parseGenres'
import promoterNames from '../../content/promoter-names.json'
import { namedPeople } from '../../domain/promoters'

const HAS_TAGS = /<[a-z][\s\S]*>/i

/**
 * URL solta ou @perfil do Instagram. O @ não pode vir colado a letra, número, ponto ou "/"
 * (assim e-mails como "nome@site.pt" e URLs com @ não viram perfil).
 */
const LINKABLE = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]|(?<![\w.@/])@([A-Za-z0-9._]{2,30}[A-Za-z0-9_])/g

/** Textos dos rótulos curtos, no idioma ativo. */
export type DescriptionLabels = {
  /** Link para uma publicação/reel do Instagram ("Ver no Instagram"). */
  instagramPost: string
}

/**
 * Descrição do calendário (HTML de terceiros) → HTML seguro para renderizar.
 * - Texto puro: quebras de linha viram <br>.
 * - Sanitiza com DOMPurify (sem scripts, estilos, iframes…).
 * - URLs soltas e @perfis viram links; todos abrem em nova aba.
 * - Link cujo texto é a própria URL ganha um rótulo curto (ver `friendlyLinkText`).
 * - Os estilos que o app reconhece no texto viram tags com a cor do gênero (ver `tagGenres`).
 * - DJs e professores citados só pelo nome (sem @) ficam em destaque (ver `tagPeople`).
 * - Links de perfil do Instagram e do Facebook ganham o ícone da rede antes do texto.
 * - Link repetido entre parênteses logo depois do mesmo link ou da hashtag dele sai (ver `removeParenthesizedRepeats`).
 * - "Nome (@perfil)" vira um link só, com o ícone e o nome (ver `nameProfileLinks`).
 */
export function renderDescription(raw: string, labels: DescriptionLabels): string {
  // Sem suporte a DOMPurify, ele devolveria a entrada sem sanitizar: mostra só o texto.
  if (!DOMPurify.isSupported) {
    const text = document.createElement('div')
    text.textContent = raw.replace(/<[^>]*>/g, ' ')
    return text.innerHTML
  }

  const html = HAS_TAGS.test(raw) ? raw : raw.replace(/\r?\n/g, '<br>')
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style', 'img', 'iframe', 'form', 'input'],
  })

  // Entrada que o DOMPurify não consegue processar: sem descrição.
  if (!fragment) return ''

  linkifyTextNodes(fragment)

  for (const anchor of fragment.querySelectorAll('a')) {
    anchor.setAttribute('target', '_blank')
    anchor.setAttribute('rel', 'noopener noreferrer')
    const text = anchor.textContent?.trim() ?? ''
    if (/^https?:\/\//i.test(text)) {
      anchor.textContent = friendlyLinkText(anchor.href, labels)
      anchor.title = anchor.href // URL completa ao passar o mouse
    }
    const network = socialNetwork(anchor.href)
    if (network) anchor.prepend(socialIcon(network, 'mr-0.5 inline size-[1.05em] align-[-0.15em]'))
  }

  removeParenthesizedRepeats(fragment)
  nameProfileLinks(fragment)
  removeRepeatedLinkLines(fragment)
  // Depois dos links: "#Salsa (…/tags/salsa)" vira link inteiro antes de "Salsa" virar tag de estilo.
  tagPeople(fragment)
  tagGenres(fragment)

  const container = document.createElement('div')
  container.append(fragment)
  // Mais de uma linha em branco seguida vira uma só.
  return container.innerHTML.replace(/(<br>\s*){3,}/g, '<br><br>')
}

/** Mesmo destino, com ou sem www, barra final ou caixa diferente. */
const linkKey = (href: string) => {
  let key = href.toLowerCase().replace('://www.', '://').replace(/\/+$/, '')
  try {
    key = decodeURIComponent(key)
  } catch {
    // URL com % solto: compara como está.
  }
  return key.normalize('NFC')
}

/** Hashtag do link de hashtag do Instagram (instagram.com/explore/tags/salsa → "salsa"). */
function instagramTag(href: string): string | undefined {
  const match = linkKey(href).match(/^https?:\/\/(?:[\w-]+\.)?instagram\.com\/explore\/tags\/([^/?#]+)/)
  return match?.[1]
}

/**
 * Link repetido entre parênteses (a descrição traz o texto e, depois, a URL por extenso):
 * - "@perfil (instagram.com/perfil)": a URL vira "@perfil" de novo; o "(…)" sai.
 * - "#salsa (instagram.com/explore/tags/salsa)": a hashtag vira o link e o "(…)" sai.
 */
function removeParenthesizedRepeats(root: DocumentFragment) {
  for (const anchor of [...root.querySelectorAll('a')]) {
    const before = anchor.previousSibling
    const after = anchor.nextSibling
    if (!(before instanceof Text) || !(after instanceof Text) || !/\(\s*$/.test(before.data) || !/^\s*\)/.test(after.data)) continue
    const textBefore = before.data.replace(/\s*\(\s*$/, '')
    const previous = before.previousSibling
    const sameLink = !textBefore.trim() && previous instanceof HTMLAnchorElement && linkKey(previous.href) === linkKey(anchor.href)
    const tag = instagramTag(anchor.href)
    const hashtag = tag ? textBefore.match(/#([\p{L}\p{N}_]+)$/u) : null
    const sameTag = hashtag && hashtag[1].toLowerCase().normalize('NFC') === tag
    if (!sameLink && !sameTag) continue
    after.data = after.data.replace(/^\s*\)/, '')
    if (sameTag && hashtag) {
      before.data = textBefore.slice(0, -hashtag[0].length)
      const link = document.createElement('a')
      link.href = anchor.href
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = hashtag[0]
      before.after(link)
    } else {
      before.data = textBefore
    }
    anchor.remove()
  }
}

/** Palavras de papel antes do nome que ficam fora do link ("Aula com Ana (@ana)" → link "Ana"); "DJ" fica. */
const ROLE_WORDS = new Set([
  'professor',
  'professora',
  'professores',
  'prof',
  'prof.',
  'aula',
  'aulas',
  'com',
  'mais',
  'info',
  'info:',
  'por',
  'e',
])
// Nome antes do "(": palavras que começam com maiúscula ou número ("DJ Ray", "Espaço Baião", "Ray DJ Music").
const NAME_BEFORE_PAREN = /((?:[\p{Lu}\p{N}][\p{L}\p{N}'’.&-]*[ \t]+)*[\p{Lu}\p{N}][\p{L}\p{N}'’.&-]*)[ \t]*\([ \t]*$/u

/**
 * "Nome (@perfil)", o formato do /new: o nome vira o texto do link do perfil (com o ícone da rede) e o "(@…)" sai;
 * o @ fica no title. As palavras de papel no começo ("Aula com", "Professor") ficam fora do link.
 */
function nameProfileLinks(root: DocumentFragment) {
  for (const anchor of [...root.querySelectorAll('a')]) {
    if (!socialNetwork(anchor.href)) continue
    const before = anchor.previousSibling
    const after = anchor.nextSibling
    if (!(before instanceof Text) || !(after instanceof Text) || !/^[ \t]*\)/.test(after.data)) continue
    const match = before.data.match(NAME_BEFORE_PAREN)
    if (!match) continue
    const words = match[1].split(/[ \t]+/)
    while (words.length > 1 && ROLE_WORDS.has(words[0].toLowerCase())) words.shift()
    const name = words.join(' ')
    if (ROLE_WORDS.has(name.toLowerCase())) continue
    const handle = anchor.textContent?.trim() ?? ''
    before.data = before.data.slice(0, before.data.length - match[0].length) + match[1].slice(0, match[1].length - name.length)
    after.data = after.data.replace(/^[ \t]*\)/, '')
    const icon = anchor.querySelector('svg')
    anchor.replaceChildren(...(icon ? [icon] : []), name)
    if (handle.startsWith('@')) anchor.title = handle
  }
}

const isBlank = (node: ChildNode | null) => !node || (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim())
const isLineBreak = (node: ChildNode | null) => !node || (node instanceof HTMLElement && node.tagName === 'BR')

/**
 * Link repetido sozinho numa linha (ex.: "Mais info: @perfil" e, mais abaixo, só "@perfil"): a
 * segunda linha sai. Links repetidos no meio de uma frase ficam.
 */
function removeRepeatedLinkLines(root: DocumentFragment) {
  const seen = new Set<string>()
  for (const anchor of [...root.querySelectorAll('a')]) {
    const key = linkKey(anchor.href)
    if (!seen.has(key)) {
      seen.add(key)
      continue
    }
    let before = anchor.previousSibling
    while (before && isBlank(before) && before.nodeType === Node.TEXT_NODE) before = before.previousSibling
    let after = anchor.nextSibling
    while (after && isBlank(after) && after.nodeType === Node.TEXT_NODE) after = after.nextSibling
    if (isLineBreak(before) && isLineBreak(after)) {
      after?.remove()
      anchor.remove()
    }
  }
}

/** Pastas do Instagram que não são perfil (publicação, reel, hashtag…): sem ícone. */
const INSTAGRAM_NOT_PROFILE = new Set(['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts'])

/** Rede social do link de perfil (instagram.com/perfil, facebook.com, fb.com, fb.me), para o ícone. */
function socialNetwork(href: string): SocialIconKind | undefined {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return undefined
  }
  const host = url.hostname.replace(/^(?:www|m)\./, '')
  const segments = url.pathname.split('/').filter(Boolean)
  if (host === 'instagram.com' || host.endsWith('.instagram.com'))
    return segments.length === 1 && !INSTAGRAM_NOT_PROFILE.has(segments[0]) ? 'instagram' : undefined
  if (['facebook.com', 'fb.com', 'fb.me'].includes(host) || host.endsWith('.facebook.com')) return 'facebook'
  return undefined
}

/**
 * Rótulo curto para um link que só mostrava a URL:
 * - publicação/reel do Instagram → "Ver no Instagram"
 * - perfil do Instagram → "@perfil"
 * - outros → domínio + caminho curto ("linktr.ee/lisbonwestiefest", "goandance.com/…")
 */
export function friendlyLinkText(href: string, labels: DescriptionLabels): string {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return href
  }
  const host = url.hostname.replace(/^www\./, '')
  const path = url.pathname.replace(/\/+$/, '')
  const segments = path.split('/').filter(Boolean)

  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    if (['p', 'reel', 'reels', 'tv', 'stories'].includes(segments[0] ?? '')) return labels.instagramPost
    if (segments.length === 1) return `@${segments[0]}`
  }
  if (segments.length === 0) return host
  const short = `${host}/${segments.join('/')}`
  return short.length <= 32 ? short : `${host}/…`
}

/** Classe da tag de estilo no meio do texto: a cor do gênero, como os chips, na altura da linha. */
const GENRE_TAG = 'rounded-md px-1 py-px font-bold whitespace-nowrap'

/** Nós de texto fora dos links e do que já foi destacado (pessoas, estilos). */
function plainTextNodes(root: DocumentFragment): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest('a, [data-person]')) textNodes.push(node as Text)
  }
  return textNodes
}

/** Troca trechos de um nó de texto por elementos (as partes sem trecho continuam texto). */
function replaceSpans(node: Text, spans: { start: number; end: number }[], make: (text: string, index: number) => HTMLElement) {
  const parts: (string | HTMLElement)[] = []
  let last = 0
  spans.forEach(({ start, end }, index) => {
    parts.push(node.data.slice(last, start), make(node.data.slice(start, end), index))
    last = end
  })
  parts.push(node.data.slice(last))
  node.replaceWith(...parts.filter((part) => part !== ''))
}

/** Destaque de quem é citado pelo nome: o roxo dos @, em negrito, na altura da linha. */
const PERSON_TAG = 'rounded-md bg-primary/15 px-1 py-px font-semibold text-(--primary-ink) whitespace-nowrap'

/**
 * Nome → perfil de quem foi ligado a um perfil no diretório ("name:tanya" nos `aliases` de
 * @tetiana__kuzmenko, ver profileNames): o nome vira link para o perfil, com o ícone e o nome completo. Só o
 * mapa (src/content/promoter-names.json), não o diretório inteiro: esta página é a mais vista.
 */
const PROFILE_OF_NAME = new Map(Object.entries(promoterNames as Record<string, { url: string; name?: string; djName?: string }>))

/**
 * Texto do link: o nome completo do perfil; citado como DJ ("DJ Tanya") ganha o "DJ " na frente ("DJ Tanya
 * Kuzmenko"), a não ser que o nome já tenha ("Ray DJ Music"). Como DJ (o "DJ " no texto ou o papel da
 * menção), o nome de DJ, se for outro ("DJ Ornelas"; como professor, "Ricardo Ornelas"). Sem nome no
 * perfil, o texto como veio.
 */
export function profileLabel(text: string, profile: { name?: string; djName?: string }, role?: string): string {
  const asDj = /^dj\b/i.test(text) || role === 'dj'
  const name = (asDj && profile.djName) || profile.name
  if (!name) return text
  return /^dj\b/i.test(text) && !/\bdj\b/i.test(name) ? `DJ ${name}` : name
}

/** DJs e professores citados só pelo nome (namedPeople, "DJ Duarte Ferreira"), fora dos links, em destaque. */
function tagPeople(root: DocumentFragment) {
  for (const node of plainTextNodes(root)) {
    const people = namedPeople(node.data)
    if (people.length === 0) continue
    replaceSpans(node, people, (text, index) => {
      const profile = PROFILE_OF_NAME.get(people[index].name.toLowerCase())
      const tag = document.createElement(profile ? 'a' : 'span')
      tag.dataset.person = people[index].role
      tag.className = PERSON_TAG
      tag.textContent = profile ? profileLabel(text, profile, people[index].role) : text
      if (tag instanceof HTMLAnchorElement && profile) {
        tag.href = profile.url
        tag.target = '_blank'
        tag.rel = 'noopener noreferrer'
        tag.prepend(socialIcon('instagram', 'mr-0.5 inline size-[1.05em] align-[-0.15em]'))
      }
      return tag
    })
  }
}

/** Estilos reconhecidos no texto (genreSpansInText), fora dos links e dos nomes, viram tags coloridas. */
function tagGenres(root: DocumentFragment) {
  const textNodes = plainTextNodes(root)
  for (const node of textNodes) {
    const spans = genreSpansInText(node.data)
    if (spans.length === 0) continue
    const parts: (string | HTMLElement)[] = []
    let last = 0
    for (const { start, end, genre } of spans) {
      parts.push(node.data.slice(last, start))
      const tag = document.createElement('span')
      tag.className = `${GENRE_TAG} ${genreColorClasses(genre)}`
      tag.textContent = node.data.slice(start, end)
      parts.push(tag)
      last = end
    }
    parts.push(node.data.slice(last))
    node.replaceWith(...parts.filter((part) => part !== ''))
  }
}

function linkifyTextNodes(root: DocumentFragment) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest('a')) textNodes.push(node as Text)
  }

  for (const node of textNodes) {
    const text = node.data
    const matches = [...text.matchAll(LINKABLE)]
    if (matches.length === 0) continue

    const parts = document.createDocumentFragment()
    let last = 0
    for (const match of matches) {
      const start = match.index
      parts.append(text.slice(last, start))
      const anchor = document.createElement('a')
      const handle = match[1]
      // @perfil → perfil no Instagram (os perfis citados nas descrições são do Instagram).
      anchor.href = handle ? `https://www.instagram.com/${handle}/` : match[0]
      anchor.textContent = match[0]
      parts.append(anchor)
      last = start + match[0].length
    }
    parts.append(text.slice(last))
    node.replaceWith(parts)
  }
}
