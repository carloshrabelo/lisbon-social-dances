import { CheckCircleIcon, PencilSimpleIcon, PlusIcon, TicketIcon, WarningIcon, XCircleIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState } from 'react'
import { PriceChips } from '../../../features/price/PriceChips'
import {
  checkPrice,
  descriptionPriceSuggestions,
  type DraftPrice,
  type PriceCheck,
  priceSuggestions,
  readsFromDescription,
} from './eventDraft'
import { track } from '../../../analytics/track'

type Props = {
  /** O preço que o app vai ler (do título, da descrição) ou um valor escrito no nome. */
  shown: DraftPrice | undefined
  /** Preço no título. */
  onChange: (price: string) => void
  /** Preço que não cabe no título: vai para a descrição. */
  onToDescription: (price: string) => void
  /** Valor escrito no nome: sai do nome e vira o preço. */
  onMoveFromName: () => void
  /** O título tem tag ("Tag • Nome • Preço"): sem ela, o preço precisa começar pelo valor. */
  withTag: boolean
}

/** Cabe no título (sem " • " e, sem tag, começando pelo valor); senão vai para a descrição. */
const fitsTitle = (price: string, withTag: boolean) => checkPrice(price, withTag).level !== 'error'

/** O que o campo diz do preço mostrado, conforme a origem. */
function shownCheck(shown: DraftPrice | undefined, withTag: boolean): PriceCheck {
  if (!shown) return checkPrice('', withTag)
  if (shown.source === 'description' && shown.unread)
    return {
      level: 'warning',
      message: 'Na descrição, mas o app não lê esse formato lá (só tabela de valores "12€ | 10€", valor com bebida ou entrada grátis).',
    }
  if (shown.source === 'description') return { level: 'ok', message: 'Lido da descrição (o título fica sem preço).' }
  if (shown.source === 'name') return { level: 'warning', message: 'Está no nome do evento: o app não lê preço no nome.' }
  return checkPrice(shown.price, withTag)
}

/**
 * Preço como tag, como o campo de estilos: mostra sempre o preço que o app vai ler, com a origem (do
 * título, da descrição ou um valor escrito no nome). Vazio, um botão "Adicionar preço". O clique abre um
 * popover com um campo livre (checado ao digitar) e os formatos que o app entende, já com os valores
 * digitados ("10 15" → "10€ ou 15€", "10€ sócios / 15€ não sócios"…). O escolhido vai para o título;
 * se não cabe lá (título sem tag e preço que não começa pelo valor), vai para a descrição.
 */
export function PriceTag({ shown, onChange, onToDescription, onMoveFromName, withTag }: Props) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverId = useId()
  const value = shown?.price ?? ''
  const check = shownCheck(shown, withTag)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (price: string) => {
    if (fitsTitle(price, withTag)) onChange(price)
    else onToDescription(price)
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <button
          ref={triggerRef}
          {...track('new.price')}
          type="button"
          aria-expanded={open}
          aria-controls={popoverId}
          onClick={() => setOpen((current) => !current)}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            value
              ? 'border-border bg-card hover:border-muted-foreground/40'
              : 'border-dashed border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          <TicketIcon className="size-5 shrink-0" aria-hidden="true" />
          {value ? (
            <>
              <span className="sr-only">Preço: {value}. Editar.</span>
              <span aria-hidden="true">
                <PriceChips price={value} variant="auto" locale="pt-BR" />
              </span>
              {shown?.source !== 'title' && (
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {shown?.source === 'description' ? 'da descrição' : 'no nome'}
                </span>
              )}
              <PencilSimpleIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </>
          ) : (
            <>
              <PlusIcon className="size-4" aria-hidden="true" weight="bold" />
              Adicionar preço
            </>
          )}
        </button>
        {shown?.source === 'name' && (
          <button
            {...track('new.price-from-name')}
            type="button"
            onClick={onMoveFromName}
            className="cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold text-primary-ink hover:bg-muted"
          >
            Mover para o preço
          </button>
        )}
        {shown?.source === 'title' && (
          <button
            {...track('new.price-remove')}
            type="button"
            onClick={() => onChange('')}
            aria-label="Tirar o preço"
            title="Tirar o preço"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <XIcon className="size-5" aria-hidden="true" />
          </button>
        )}
        {value && <code className="text-xs text-muted-foreground">{value}</code>}
      </div>
      <CheckLine check={check} className="mt-1" />
      {open && (
        <PriceForm
          id={popoverId}
          initial={value}
          withTag={withTag}
          onPick={pick}
          className="absolute top-full left-0 z-30 mt-2 w-[min(28rem,calc(100vw-2rem))] rounded-2xl border-2 border-b-4 border-border bg-card p-3 shadow-md"
        />
      )}
    </div>
  )
}

/**
 * O editor do preço (campo livre checado ao digitar + os formatos que o app entende): no popover do campo
 * Preço e no balão do chip de preço da descrição (`target: 'description'`, onde o preço fica na descrição).
 */
export function PriceForm({
  id,
  initial,
  withTag,
  onPick,
  target = 'title',
  className = '',
  fill = false,
}: {
  id?: string
  initial: string
  withTag: boolean
  onPick: (price: string) => void
  /** Para onde vai o preço escolhido: o título (ou a descrição, se não couber) ou fica na descrição. */
  target?: 'title' | 'description'
  /** Moldura e posição (quem usa decide). */
  className?: string
  /** Ocupa a altura que sobrar (num contêiner flex de altura limitada): só a lista de formatos rola. */
  fill?: boolean
}) {
  const [input, setInput] = useState(initial)
  const typed = input.trim()
  const inDescription = target === 'description'
  const fits = !inDescription && fitsTitle(typed, withTag)
  const blocked = typed.includes(' • ')
  const check: PriceCheck = inDescription
    ? readsFromDescription(typed)
      ? { level: 'ok', message: 'O app lê este preço na descrição.' }
      : {
          level: 'warning',
          message: 'O app não lê esse formato na descrição (só tabela de valores "12€ | 10€", valor com bebida ou entrada grátis).',
        }
    : fits || blocked
      ? checkPrice(typed, withTag)
      : readsFromDescription(typed)
        ? { level: 'ok', message: 'Não cabe no título sem tag: vai para a descrição, onde o app o lê.' }
        : {
            level: 'warning',
            message:
              'Não cabe no título sem tag: vai para a descrição, mas lá o app só lê tabela de valores ("12€ | 10€"), valor com bebida ou entrada grátis.',
          }
  // Na descrição, só os formatos que o app lê lá (senão o trecho deixa de ser preço e o chip some).
  const suggestions = inDescription ? descriptionPriceSuggestions(typed) : priceSuggestions(typed)
  const inputId = useId()

  return (
    <div id={id} role="dialog" aria-label="Preço" className={`${fill ? 'flex min-h-0 flex-1 flex-col gap-3' : 'space-y-3'} ${className}`}>
      <div className="space-y-1">
        <label htmlFor={inputId} className="text-sm font-semibold">
          Valor ou texto do preço
        </label>
        <input
          id={inputId}
          autoFocus
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (typed && !blocked) onPick(typed)
          }}
          placeholder="10 · 10 15 · 10€ ou 15€ · Gratuito"
          className="h-11 w-full rounded-lg border border-border bg-card px-3"
        />
        <p className="text-xs text-muted-foreground">
          Digite os valores para preencher os formatos abaixo, ou escreva o preço (Enter usa o que foi digitado).
        </p>
        {typed && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CheckLine check={check} />
            <button
              {...track('new.price-pick', 'typed')}
              type="button"
              disabled={blocked}
              onClick={() => onPick(typed)}
              className="cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold text-primary-ink hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              {inDescription || fits || blocked ? `Usar “${typed}”` : `Pôr “${typed}” na descrição`}
            </button>
          </div>
        )}
      </div>
      <div className={fill ? 'flex min-h-0 flex-1 flex-col' : ''}>
        <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Formatos que o app entende</p>
        <ul className={`divide-y divide-border overflow-y-auto ${fill ? 'min-h-0 flex-1' : 'max-h-72'}`}>
          {suggestions.map((suggestion) => (
            <li key={suggestion.price}>
              <button
                {...track('new.price-pick', 'suggestion')}
                type="button"
                onClick={() => onPick(suggestion.price)}
                className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{suggestion.label}</span>
                  <code className="block text-xs text-muted-foreground">{suggestion.price}</code>
                </span>
                <span aria-hidden="true">
                  <PriceChips price={suggestion.price} variant="auto" locale="pt-BR" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const CHECK_STYLE = {
  ok: { Icon: CheckCircleIcon, className: 'text-muted-foreground' },
  warning: { Icon: WarningIcon, className: 'text-amber-700 dark:text-amber-400' },
  error: { Icon: XCircleIcon, className: 'text-red-700 dark:text-red-400' },
} as const

function CheckLine({ check, className = '' }: { check: PriceCheck; className?: string }) {
  const { Icon, className: color } = CHECK_STYLE[check.level]
  return (
    <p className={`flex items-start gap-1 text-xs ${color} ${className}`} role={check.level === 'error' ? 'alert' : undefined}>
      <Icon className="mt-px size-4 shrink-0" aria-hidden="true" />
      {check.message}
    </p>
  )
}
