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

export type LabSectionId = 'create' | 'review' | 'people' | 'data' | 'design'

export const LAB_SECTIONS: { id: LabSectionId; title: string; description: string }[] = [
  { id: 'create', title: 'Criação', description: 'Eventos novos no formato que o app entende, antes de irem para o calendário.' },
  { id: 'review', title: 'Revisão', description: 'O que corrigir no calendário: texto, preço e local dos eventos.' },
  { id: 'people', title: 'Pessoas', description: 'Quem organiza, ensina e toca: lido dos eventos e de src/content/promoters.json.' },
  { id: 'data', title: 'Dados', description: 'Textos que vêm do calendário e são traduzidos no app (src/i18n/).' },
  { id: 'design', title: 'Design', description: 'Opções de interface comparadas antes de mudar o app (e o porquê do que foi escolhido).' },
]

export type LabTool = LabPage & {
  section: LabSectionId
  /** Card no índice. */
  card: { title: string; description: string }
  /** Abas: páginas filhas, mostradas dentro do `load` da ferramenta (um layout com <Outlet />). */
  tabs?: readonly (LabPage & { label: string })[]
}

export const LAB_TOOLS = [
  {
    path: '/new',
    section: 'create',
    title: 'Novo evento',
    description: 'Criar um evento com prévia do card',
    load: () => import('./create/NewEvent'),
    card: {
      title: 'Novo evento',
      description:
        'Formulário com a prévia do card ao lado, preço com os formatos que o app entende, "Copiar tudo" e o Google Agenda já preenchido para criar o evento.',
    },
  },
  {
    path: '/review',
    section: 'review',
    title: 'Revisão',
    description: 'Revisão dos eventos do calendário',
    load: () => import('./review/ReviewLayout'),
    card: {
      title: 'Revisão dos eventos',
      description:
        'Ortografia, perfis escritos errado e eventos repetidos; eventos sem preço; eventos sem local e locais sem coordenadas. Com o link do Google Agenda para corrigir.',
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
        label: 'Sem preço',
        title: 'Sem preço',
        description: 'Eventos sem preço',
        load: () => import('./review/NoPrice'),
      },
      {
        path: '/review/no-venue',
        label: 'Sem local',
        title: 'Sem local',
        description: 'Eventos sem local',
        load: () => import('./review/NoVenue'),
      },
    ],
  },
  {
    path: '/lab/promoters',
    section: 'people',
    title: 'Promotores',
    description: 'Responsáveis pelos eventos',
    load: () => import('./people/Promoters'),
    card: {
      title: 'Responsáveis pelos eventos',
      description: 'Perfis do Instagram e "Organização: …" citados nos eventos (src/domain/promoters.ts), por promotor ou por evento.',
    },
  },
  {
    path: '/lab/promoter-directory',
    section: 'people',
    title: 'Diretório de promotores',
    description: 'Promotores com redes, locais e estilos',
    load: () => import('./people/PromoterDirectory'),
    card: {
      title: 'Diretório: redes, locais e estilos',
      description:
        'Um registro por perfil do promoters.json (atualizado todo dia pela Action "Update data"), com as redes, os locais, os estilos e o último evento.',
    },
  },
  {
    path: '/lab/people',
    section: 'people',
    title: 'Envolvidos',
    description: 'Promotores, professores e DJs',
    load: () => import('./people/People'),
    card: {
      title: 'Envolvidos por grupo',
      description: 'Promotores, professores, DJs, locais e outros, com foto (ou iniciais) e o @ de cada um.',
    },
  },
  {
    path: '/lab/prices',
    section: 'data',
    title: 'Preços',
    description: 'Lista de preços dos eventos',
    load: () => import('./data/Prices'),
    card: {
      title: 'Tradução dos preços',
      description: 'Preços distintos dos eventos, com a versão em pt-BR e en-US e o que ficou sem tradução.',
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
      description: 'Sugestões de ícone para Dança e para o filtro, e de nome e ícone para Mapa e Sobre, com prévia.',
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
      description: 'Nove paletas para os estilos (a atual, a do Pas de Deux e outras), com prévia nos dois temas e o porquê de cada cor.',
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
      description:
        'Como o app mostra os preços (chips com rótulo) no card de evento, as variações de chips com exemplos ou com os preços reais, e os formatos em texto de antes.',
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
      description:
        'Protótipo: o mesmo contêiner do skeleton anima até a altura do card que chega (medindo a altura ou com View Transition), comparado com a troca direta.',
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
]
