// Exemplos de descrição do formulário de criação (/lab/new-event), um por arquivo em ./samples/*.md
// (na ordem do nome do arquivo). Formato: a 1ª linha "# Nome" é o nome do botão; o resto, o texto que
// entra na descrição, como está. Exemplo novo: criar o .md (os testes conferem que o app lê estilos e
// preço nele).

const FILES = import.meta.glob<string>('./samples/*.md', { query: '?raw', import: 'default', eager: true })

export type DescriptionSample = { name: string; text: string }

/** "# Nome\n\ntexto…" → nome e texto. */
export function parseSample(markdown: string): DescriptionSample {
  const [first = '', ...rest] = markdown.replace(/\r\n/g, '\n').split('\n')
  return { name: first.replace(/^#\s*/, '').trim(), text: rest.join('\n').trim() }
}

export const DESCRIPTION_SAMPLES: DescriptionSample[] = Object.keys(FILES)
  .sort()
  .map((path) => parseSample(FILES[path]))
