import {
  ClockIcon,
  DoorOpenIcon,
  GiftIcon,
  GraduationCapIcon,
  type Icon,
  MoonIcon,
  ReceiptIcon,
  UserCheckIcon,
  UserIcon,
  WineIcon,
} from '@phosphor-icons/react'
import { labeledPrice, type PriceLabel, type PriceOption } from '../../domain/price/labeledPrice'
import { translatePrice } from '../../domain/price/translatePrice'
import type { Locale } from '../../i18n/locale'
import { MESSAGES } from '../../i18n/messages'
import { formatEuro } from '../../lib/money'

// Conteúdo dos chips de preço (valor, rótulo, detalhe), separado do desenho: os chips do app (PriceChips) e os da
// imagem da semana (drawWeek, no canvas) saem daqui.

/** Texto do rótulo no idioma (textos em src/i18n/messages, seção `price`). */
function labelText(label: PriceLabel, arg: string | undefined, locale: Locale): string {
  const text = MESSAGES[locale].price
  if (label === 'students') return text.students(arg)
  if (label === 'until') return text.until(arg ?? '')
  return text[label]
}

const ICONS: Record<PriceLabel, Icon> = {
  members: UserCheckIcon,
  nonMembers: UserIcon,
  students: GraduationCapIcon,
  door: DoorOpenIcon,
  drink: WineIcon,
  withDrink: WineIcon,
  minimum: ReceiptIcon,
  until: ClockIcon,
  after: MoonIcon,
}

/** Valor da opção ("5€", "Gratuito", "Pago") e o rótulo dela, no idioma. */
function describe(option: PriceOption, locale: Locale): { value: string; label?: string; icon?: Icon; uncertain?: string } {
  const value =
    option.amount !== undefined
      ? formatEuro(option.amount, locale)
      : option.free
        ? MESSAGES[locale].price.free
        : translatePrice(option.text ?? '', locale)
  const uncertain = option.uncertain ? MESSAGES[locale].price.uncertain : undefined
  if (option.label) return { value, uncertain, label: labelText(option.label, option.labelArg, locale), icon: ICONS[option.label] }
  if (option.rawLabel) return { value, uncertain, label: option.rawLabel }
  return { value, uncertain, ...(option.free ? { icon: GiftIcon } : {}) }
}

export type PriceItem = ReturnType<typeof describe> & { detail: boolean }

/** Os chips de um preço do calendário e o que vai depois deles (flexível, observação), no idioma. */
export function priceItems(price: string, locale: Locale): { items: PriceItem[]; extras: string[] } {
  const parsed = labeledPrice(price)
  // Faixa ("5€ to 15€") também em dois chips: 5€ e 15€.
  const items: PriceItem[] = parsed.options.map((option) => ({ ...describe(option, locale), detail: !!option.detail }))
  // Observação no idioma ("5€?" → "€5?"), sem a maiúscula que o translatePrice põe no começo.
  const note = parsed.note && translatePrice(parsed.note, locale)
  const extras = [
    parsed.flexible ? MESSAGES[locale].price.flexible : undefined,
    note && parsed.note && /^\p{Ll}/u.test(parsed.note) ? note.charAt(0).toLowerCase() + note.slice(1) : note,
  ].filter((extra): extra is string => !!extra)
  return { items, extras }
}

/** Cada valor com os seus detalhes logo depois: [[10€, 8€ bebida incluída]], [[5€], [10€]]. */
export function groupDetails(items: PriceItem[]): PriceItem[][] {
  const groups: PriceItem[][] = []
  for (const item of items) {
    if (item.detail && groups.length > 0) groups[groups.length - 1].push(item)
    else groups.push([item])
  }
  return groups
}
