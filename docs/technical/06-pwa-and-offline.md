# 06. PWA e offline

O app é instalável (Android, iPhone, desktop) e abre sem internet com os últimos eventos vistos.

## O que fica no aparelho

```mermaid
flowchart TB
  subgraph SW["Service worker (Workbox, vite-plugin-pwa)"]
    PRE["Precache<br/>JS, CSS, HTML, fontes, ícones<br/>(**/*.{js,css,html,svg,png,ico,woff2})"]
    NAV["navigateFallback<br/>index.html"]
    OSM["Runtime cache osm-tiles<br/>tiles do mapa já vistos<br/>(CacheFirst, 300 tiles, 7 dias)"]
  end
  subgraph LS["localStorage"]
    Q["lisbon-social-dance:queries<br/>eventos e geocodificação (24 h)"]
    Z["tema, idioma, eventos acompanhados,<br/>aviso de instalação"]
    V["lisbon-social-dance:visits<br/>primeira/última visita, nº de dias"]
  end
```

- **O que não entra no precache:**
  - `/events-cache.json` (570 KB), que só é usado quando a API falha;
  - os arquivos do SWR, que estão em outro domínio.
- **Offline:** o app abre pelo service worker, e os eventos saem do `localStorage` (até 24 h).
- **Aviso de offline:** a agenda e o mapa mostram "Sem internet: mostrando os eventos salvos em …", com a hora
  da última atualização da janela (`dataUpdatedAt`), ou "sem eventos salvos" (`src/components/OfflineBanner.tsx`,
  conexão por `src/lib/useOnline.ts`).
- **Mapa offline:** só os tiles que a pessoa já viu, com limite de quantidade e idade; nada é baixado antes,
  como pede a política de uso do OpenStreetMap. O `TileLayer` usa `crossOrigin` para a resposta ser CORS
  (uma resposta opaca ocuparia ~7 MB da cota cada).
- **Armazenamento persistente:** no app instalado, `navigator.storage.persist()` pede ao navegador para não
  apagar os dados por falta de espaço ou por falta de uso (no iOS, 7 dias). O navegador decide sem perguntar
  (`src/pwa/installPrompt.ts`).

## Link de instalação

`/?install` (ou qualquer página com `?install`) mostra o aviso de instalação na hora, mesmo se já dispensado. O
navegador sempre exige a confirmação da pessoa; não existe instalação automática.

| Onde abre | O que aparece |
|---|---|
| Chrome/Edge com o convite liberado | Botão "Instalar app" |
| Android sem o convite ainda | Caminho pelo menu do navegador; vira botão quando o convite chega |
| iPhone/iPad | Compartilhar → Adicionar à Tela de Início |
| Navegador interno (Instagram, Facebook) | Pedido para abrir no Chrome ou Safari |
| Desktop sem convite (ex.: Firefox), app já instalado ou tema externo | Nada |

## Atualização

```mermaid
sequenceDiagram
  participant D as Deploy novo
  participant SW as Service worker
  participant A as App aberto

  D->>SW: novo sw.js (registerType: autoUpdate)
  SW->>SW: instala, skipWaiting, clientsClaim
  SW->>SW: cleanupOutdatedCaches
  SW-->>A: próxima navegação já usa a versão nova
```

- Sem botão de "atualizar": a versão nova assume sozinha.
- Quem instalou o app vê o nome e o ícone novos do manifest só depois que o sistema atualiza. No iOS, é preciso
  reinstalar.

## Relação com os caches de dados

O service worker cuida do **app** (código e telas). Os **eventos** ficam com o TanStack Query (aparelho) e com as
camadas de [03. Cache e SWR](03-cache-and-swr.md). O próximo passo previsto no `SWR.md` é um `StaleWhileRevalidate` no
Workbox para os arquivos do SWR, para abrir offline com dados de até 2 h.
