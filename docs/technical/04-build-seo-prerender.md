# 04. Build, SEO e páginas estáticas

O GitHub Pages só serve arquivos. Para buscadores e prévias de link (WhatsApp, Instagram) verem o conteúdo, o build
gera **páginas estáticas** depois do `vite build`: é o *prerender*.

## O build

```mermaid
flowchart LR
  TSC["tsc -b<br/>tipos"] --> VITE["vite build<br/>dist/ com JS, CSS,<br/>service worker"]
  VITE --> PRE["node scripts/prerender.ts"]
  CACHE[(".cache/events.json<br/>ontem → +90 dias")] --> PRE
  PRE --> OUT

  subgraph OUT["dist/"]
    IDX["index.html<br/>+ lista dos próximos eventos<br/>+ initial-events (14 dias)"]
    EV["event/#lt;slug#gt;/index.html<br/>uma por evento"]
    E404["404.html<br/>(o app: rotas sem página)"]
    SM["sitemap.xml<br/>rotas fixas + eventos futuros"]
    LEG["evento/, mapa/, info/…<br/>redirecionam"]
    ECJ["events-cache.json"]
  end
```

- O prerender **usa o código do app no Node**: um servidor do Vite em modo `ssrLoadModule` (`scripts/lib/app.ts`). O
  HTML, o JSON-LD e o sitemap saem das mesmas funções do app (`src/seo/prerender.ts`).
- **Os eventos vêm do cache diário** (no deploy, gerado no passo anterior com a chave dos scripts). Com o mock, vêm do
  mock.

## Página de um evento

```mermaid
flowchart TB
  T["index.html (template)"] --> R["renderEventPage"]
  E["DanceEvent"] --> R
  R --> H["#lt;head#gt;<br/>title, description, canonical,<br/>Open Graph, Twitter,<br/>JSON-LD (schema.org Event)"]
  R --> B["#lt;body#gt;<br/>título, data, local, descrição<br/>(o React substitui ao carregar)"]
```

- **Quem lê:** buscadores e prévias de link leem o `<head>`. A pessoa vê o app, que substitui o conteúdo.
- **Quais eventos ganham página:** de 30 dias atrás a +90 dias. Os já passados vêm de `.cache/past-events.json` (gerado pelo
  `events:cache`, não publicado), avisam que o evento já aconteceu e levam aos próximos do mesmo estilo e local. O link
  de um evento mais antigo continua funcionando: o `404.html` abre o app, e o `eventsLoader` leva o feed ao dia do evento.
- **Sem local no calendário:** a página sai sem `DanceEvent` no JSON-LD (o Google exige `location`).
- **Links antigos** (`/evento/<slug>`): uma página que redireciona para `/event/<slug>/`.

## Link fixo dos eventos que se repetem

`/event/forro-da-liberdade/` mostra sempre a próxima edição (`src/domain/series.ts`). A do dia vale até as 05:00 da manhã
seguinte (`agendaToday`); depois, o link passa para a próxima, se já houver uma marcada. Sem próxima, continua na última
(`lastEditions` do `events-cache.json`, procurada até um ano atrás).

- **Quais eventos:** as séries do Google Agenda (`recurringEventId`) e as de `src/content/recurring-events.json`, criadas um evento de cada vez
  (DanSunday, que aparece só com o nome, e UDance Social Set). O slug vem do título: mudar o título muda o link. A lista está em
  `/lab/recurring`.
- **No app:** a virada acontece na hora. Se a próxima edição não está na primeira janela (mensais), o loader acha o dia dela.
- **No HTML do build:** vale a edição do último deploy, até o próximo.
- **SEO:** as edições futuras têm o canonical no link fixo, e o sitemap tem uma entrada por série.
- **"Adicionar à agenda"** continua com o link do dia.

## Páginas de conteúdo

- **Estilo** (`/bachata/`): além da introdução, um resumo calculado da primeira janela da agenda (quantos eventos, em que
  dias e onde), igual no app e no HTML (`src/domain/listingFacts.ts`, `src/seo/listingText.ts`).
- **Local** (`/venue/<slug>/`): lista escolhida à mão em `src/domain/venuePages.ts`. Para incluir um local, acrescentar
  slug, nome, endereço e os trechos do `location` que o identificam; rotas, sitemap e links saem dali.
- **Guia** (`/guide/`): o que há em cada dia da semana, pelas próximas quatro semanas, com links para estilos e locais.
- Os resumos contam só a região de Lisboa (45 km); os calendários têm também Porto, Coimbra…
- `hreflang` usa só a língua (`pt`, `en`); o `<html lang>` continua `pt-BR` e `en-US`.

## Sitemap

- Rotas fixas (`/`, `map/`, `community/`, `about/`, `install/`), estilos, guia, locais e **só os eventos futuros**.
- `lastmod` de cada evento = a última alteração no calendário (`updated` da API, no fuso de Lisboa). Sem ela, a data
  de hoje.

## Primeira janela no HTML

```mermaid
sequenceDiagram
  participant B as Build (prerender)
  participant H as index.html
  participant A as App (navegador)

  B->>H: script JSON initial-events<br/>generatedAt + page (start, end, items)
  A->>H: lê e remove o script (uma vez)
  A->>A: start == dia pedido e query vazia?
  A->>A: setQueryData(updatedAt = generatedAt)
```

Os cards aparecem assim que o JavaScript carrega, sem esperar nenhuma rede. Ver [03](03-cache-and-swr.md).

## O que ainda limita o LCP

O React faz `createRoot().render()`: ele **descarta** o HTML gerado e redesenha. O caminho para o primeiro card já
estar pronto no HTML é renderizar o app no build e **hidratar** (`hydrateRoot`). Os detalhes estão no
`LIGHTHOUSE.md`, na seção "O que falta: LCP".
