import type { ComponentType } from 'react'

/**
 * Laboratório (/lab): fonte única das páginas. As rotas (src/router.tsx), o índice (LabIndex), o título
 * do Header e o <head> de cada página (LabLayout) saem daqui. Página nova: criar o componente na pasta
 * da seção e acrescentar uma entrada em LAB_TOOLS (e o ícone em LabIndex, que o TypeScript cobra).
 */

type Load = () => Promise<{ default: ComponentType }>

export type LabPage = {
  /** Endereço completo: '/lab/icons'; a revisão ('/review') e o novo evento ('/new') ficam na raiz, mas são do laboratório. */
  path: string
  /** Título no Header e na aba do navegador (com "(lab)"). */
  title: string
  /** Meta description. */
  description: string
  load: Load
}

export type LabSectionId = 'calendar' | 'design'

export const LAB_SECTIONS: { id: LabSectionId; title: string; description: string }[] = [
  {
    id: 'calendar',
    title: 'Manutenção do calendário',
    description: 'O que criar e corrigir no calendário, com quanto falta em cada página.',
  },
  { id: 'design', title: 'Decisões de design', description: 'Opções comparadas antes de mudar o app e o porquê do que foi escolhido.' },
]

export type LabTool = LabPage & {
  section: LabSectionId
  /** Card no índice. */
  card: { title: string; description: string }
  /** Abas: páginas filhas, mostradas dentro do `load` da ferramenta (um layout com <Outlet />). */
  tabs?: readonly (LabPage & { label: string })[]
}

/**
 * Editar evento (/edit/<id>): página do laboratório sem card no índice; abre pelo "Editar" nos detalhes de um
 * evento (com a flag editor).
 */
export const LAB_EDIT_EVENT: LabPage = {
  path: '/edit/:id',
  title: 'Editar evento',
  description: 'Editar um evento com prévia do card',
  load: () => import('./create/EditEvent'),
}

export const LAB_TOOLS = [
  {
    path: '/new',
    section: 'calendar',
    title: 'Novo evento',
    description: 'Criar um evento com prévia do card',
    load: () => import('./create/NewEvent'),
    card: {
      title: 'Novo evento',
      description: 'Formulário com a prévia do card e o Google Agenda já preenchido.',
    },
  },
  {
    path: '/review',
    section: 'calendar',
    title: 'Revisão',
    description: 'Revisão dos eventos do calendário',
    load: () => import('./review/ReviewLayout'),
    card: {
      title: 'Revisão dos eventos',
      description: 'Texto, perfis e repetidos; eventos sem preço, sem local ou com aula.',
    },
    tabs: [
      {
        path: '/review',
        label: 'Texto',
        title: 'Revisão',
        description: 'Erros de texto nos eventos',
        load: () => import('./review/TextReview'),
      },
      {
        path: '/review/no-price',
        label: 'Preço',
        title: 'Sem preço',
        description: 'Eventos sem preço',
        load: () => import('./review/NoPrice'),
      },
      {
        path: '/review/no-venue',
        label: 'Local',
        title: 'Sem local',
        description: 'Eventos sem local',
        load: () => import('./review/NoVenue'),
      },
      {
        path: '/review/classes',
        label: 'Aulas',
        title: 'Aulas',
        description: 'Eventos com aula ou workshop',
        load: () => import('./review/Classes'),
      },
    ],
  },
  {
    path: '/lab/recurring',
    section: 'calendar',
    title: 'Eventos recorrentes',
    description: 'Eventos que se repetem e o link fixo de cada um',
    load: () => import('./recurring/RecurringLayout'),
    card: {
      title: 'Eventos recorrentes',
      description: 'Quais se repetem, o link fixo de cada um e os que ainda não têm.',
    },
    tabs: [
      {
        path: '/lab/recurring',
        label: 'Com link fixo',
        title: 'Eventos recorrentes',
        description: 'Eventos que se repetem e o link fixo de cada um',
        load: () => import('./recurring/FixedLink'),
      },
      {
        path: '/lab/recurring/no-link',
        label: 'Sem link fixo',
        title: 'Repetidos sem link fixo',
        description: 'Eventos com o mesmo título, sem repetição no Google Agenda',
        load: () => import('./recurring/NoFixedLink'),
      },
    ],
  },
  {
    path: '/lab/people',
    section: 'calendar',
    title: 'Pessoas',
    description: 'Promotores, professores, DJs e locais',
    load: () => import('./people/People'),
    card: {
      title: 'Pessoas',
      description: 'Promotores, professores e DJs: nomes, papéis, redes e eventos.',
    },
  },
  {
    path: '/lab/venues',
    section: 'calendar',
    title: 'Locais',
    description: 'Locais dos eventos',
    load: () => import('./venues/Venues'),
    card: {
      title: 'Locais',
      description: 'Grafias do mesmo lugar, duplicados e nomes que são só o endereço.',
    },
  },
  {
    path: '/lab/prices',
    section: 'calendar',
    title: 'Preços',
    description: 'Lista de preços dos eventos',
    load: () => import('./data/Prices'),
    card: {
      title: 'Tradução dos preços',
      description: 'Preços dos eventos em pt-BR e en-US e o que ficou sem tradução.',
    },
  },
  {
    path: '/lab/week-shot',
    section: 'design',
    title: 'Prévia do exportar',
    description: 'Prévia da imagem do dia, da semana e do texto',
    load: () => import('./design/WeekShotPreview'),
    card: {
      title: 'Prévia do exportar',
      description: 'A imagem do dia, a da semana e o texto, com dia, estilos e tema escolhidos, sem baixar.',
    },
  },
  {
    path: '/lab/ui-kit',
    section: 'design',
    title: 'UI Kit',
    description: 'Componentes do app com variações e estados',
    load: () => import('./design/UiKit'),
    card: {
      title: 'UI Kit',
      description: 'Cores, tipografia, botões, chips, controles e o card de evento, nos dois temas.',
    },
  },
  {
    path: '/lab/icons',
    section: 'design',
    title: 'Ícones',
    description: 'Sugestões de ícones',
    load: () => import('./design/Icons'),
    card: {
      title: 'Ícones e nomes',
      description: 'Ícone para Dança e para o filtro; nome e ícone para Mapa e Sobre.',
    },
  },
  {
    path: '/lab/genre-colors',
    section: 'design',
    title: 'Cores dos estilos',
    description: 'Paletas de cor para os estilos de dança',
    load: () => import('./design/GenreColors'),
    card: {
      title: 'Cores dos estilos',
      description: 'Nove paletas para os estilos, nos dois temas, e o porquê de cada cor.',
    },
  },
  {
    path: '/lab/price-formats',
    section: 'design',
    title: 'Formato de preços',
    description: 'Como o app exibe os preços',
    load: () => import('./design/PriceFormats'),
    card: {
      title: 'Formato de preços',
      description: 'Chips com rótulo no card de evento e as alternativas comparadas.',
    },
  },
  {
    path: '/lab/skeleton-resize',
    section: 'design',
    title: 'Skeleton que se ajusta',
    description: 'Protótipo: o skeleton cresce ou diminui até o tamanho do card',
    load: () => import('./design/SkeletonResize'),
    card: {
      title: 'Skeleton que se ajusta ao conteúdo',
      description: 'Protótipo: o skeleton anima até a altura do card que chega.',
    },
  },
] as const satisfies readonly LabTool[]

export type LabToolPath = (typeof LAB_TOOLS)[number]['path']

/** Índice do laboratório. */
export const LAB_INDEX: LabPage = {
  path: '/lab',
  title: 'Lab',
  description: 'Ferramentas internas',
  load: () => import('./LabIndex'),
}

/** Começo dos endereços do laboratório (/lab, /new, /review): o menu mostra o item "Lab" neles. */
export const LAB_PATH_PREFIXES = [...new Set([LAB_INDEX.path, ...LAB_TOOLS.map((tool) => `/${tool.path.split('/')[1]}`)])]

/** Endereços antigos → novos (de → para; `*` mantém o resto do caminho). */
export const LAB_REDIRECTS: [from: string, to: string][] = [
  ['/lab/new-event', '/new'],
  ['/lab/no-price', '/review/no-price'],
  ['/lab/no-venue', '/review/no-venue'],
  ['/lab/review/*', '/review/*'],
  ['/lab/promoter-directory', '/lab/people'],
  ['/lab/promoters', '/lab/people'],
]
