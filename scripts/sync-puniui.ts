// Copia os componentes da PuniUI para src/puniui (`pnpm sync:puniui <caminho do checkout da PuniUI>`).
// A PuniUI é distribuída como arquivos copiados (como o shadcn/ui): o app usa cópias sem alterações, na mesma
// estrutura de pastas do repositório da PuniUI, para que os imports relativos continuem valendo. A lista ENTRIES
// diz o que o app usa; o script segue os imports relativos de cada arquivo e copia também o que eles importam.
// Depois de sincronizar: pnpm exec tsc -b && pnpm test, e conferir o diff.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

/** Arquivos da PuniUI que o app usa, relativos a src/ do repositório da PuniUI. */
export const ENTRIES = [
  'styles/theme.css',
  'components/ui/app-bar.tsx',
  'components/ui/bottom-navigation.tsx',
  'components/ui/bottom-sheet.tsx',
  'components/ui/button.tsx',
  'components/ui/card.tsx',
  'components/ui/checkbox.tsx',
  'components/ui/chip.tsx',
  'components/ui/date/calendar.tsx',
  'components/ui/date/date-picker.tsx',
  'components/ui/date/date-range-picker.tsx',
  'components/ui/empty.tsx',
  'components/ui/highlight.tsx',
  'components/ui/progress-bar.tsx',
  'components/ui/result.tsx',
  'components/ui/segmented.tsx',
  'components/ui/select.tsx',
  'components/ui/side-nav.tsx',
  'components/ui/skeleton.tsx',
  'components/ui/slider.tsx',
  'components/ui/speed-dial.tsx',
  'components/ui/spinner.tsx',
  'components/ui/switch.tsx',
  'components/ui/tabs.tsx',
  'components/ui/text-field.tsx',
  'components/ui/time-field.tsx',
  'components/ui/toggle-group.tsx',
  'components/ui/tooltip.tsx',
  'components/ui/tour.tsx',
  'lib/utils.ts',
]

const root = resolve(import.meta.dirname, '..')
const target = join(root, 'src', 'puniui')

/** Imports relativos de um arquivo (estáticos, dinâmicos e `export … from`). */
function relativeImports(source: string) {
  return [...source.matchAll(/(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+)'/g)].map(([, path]) => path)
}

/** O arquivo a que um import relativo aponta (com ou sem extensão, ou um index). */
function resolveImport(fromFile: string, spec: string) {
  const base = resolve(dirname(fromFile), spec)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')])
    if (existsSync(candidate) && !candidate.endsWith('/')) {
      try {
        readFileSync(candidate)
        return candidate
      } catch {
        // é uma pasta: tenta o próximo
      }
    }
  throw new Error(`import não encontrado: ${spec} em ${fromFile}`)
}

/** Os arquivos de ENTRIES e tudo o que eles importam, relativos a src/ da PuniUI. */
export function closure(puniSrc: string) {
  const seen = new Set<string>()
  const visit = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    if (!/\.tsx?$/.test(file)) return
    for (const spec of relativeImports(readFileSync(file, 'utf8'))) visit(resolveImport(file, spec))
  }
  for (const entry of ENTRIES) visit(join(puniSrc, entry))
  return [...seen].map((file) => relative(puniSrc, file)).sort()
}

if (import.meta.main) {
  const checkout = process.argv[2]
  if (!checkout) throw new Error('uso: pnpm sync:puniui <caminho do checkout da PuniUI>')
  const puniSrc = resolve(checkout, 'src')
  const files = closure(puniSrc)
  // Apaga as cópias anteriores (o que saiu da PuniUI ou de ENTRIES some), menos esta documentação.
  for (const entry of existsSync(target) ? readdirSync(target) : [])
    if (entry !== 'PUNIUI.md') rmSync(join(target, entry), { recursive: true, force: true })
  for (const file of files) {
    mkdirSync(dirname(join(target, file)), { recursive: true })
    copyFileSync(join(puniSrc, file), join(target, file))
  }
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim()
  writeFileSync(join(target, 'VERSION'), `${commit}\n`)
  console.log(`${files.length} arquivos da PuniUI ${commit} em src/puniui`)
}
