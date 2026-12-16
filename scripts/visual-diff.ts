/// <reference lib="dom" />
// Diferença visual entre duas versões do app (`pnpm visual:diff`), como o ca-diff, mas com os prints de
// scripts/lib/shots.ts em vez de snapshots do Chromatic. Cada versão sobe o próprio Vite com o mock (a de um
// ref num worktree em .cache/visual-diff/worktrees, com pnpm install), as telas são fotografadas com o roteiro
// DESTE checkout e comparadas pixel a pixel num Chrome; o relatório (antes, depois, diff) fica em
// .cache/visual-diff/<old>-vs-<new>/report.html.
//
//   pnpm visual:diff                          main contra o checkout (mudanças sem commit incluídas)
//   pnpm visual:diff --old HEAD               só as mudanças sem commit
//   pnpm visual:diff --old main --new minha-branch
//   pnpm visual:diff --only mobile,desktop --locale en-US --no-open --fresh
//   --min-pixels 30: abaixo disso é ruído (borda de animação, antialiasing) e fica fora do relatório
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Browser } from '@playwright/test'
import { root } from './lib/app.ts'
import { launchBrowser, type Locale, startDevServer, takeShots } from './lib/shots.ts'

const { values } = parseArgs({
  options: {
    old: { type: 'string', default: 'main' },
    new: { type: 'string', default: 'local' },
    only: { type: 'string' },
    locale: { type: 'string', default: 'pt-BR' },
    fresh: { type: 'boolean', default: false },
    'min-pixels': { type: 'string', default: '30' },
    'no-open': { type: 'boolean', default: false },
  },
})
const locale = values.locale as Locale
if (locale !== 'pt-BR' && locale !== 'en-US') throw new Error('--locale: pt-BR ou en-US')
const only = values.only?.split(',').filter(Boolean)
const minPixels = Number(values['min-pixels'])

const OUT = join(root, '.cache', 'visual-diff')
const git = (args: string[], cwd = root) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const label = (ref: string) => ref.replace(/[^\w.-]+/g, '-')

/** Commit do ref (o local, senão o de origin). */
function resolve(ref: string) {
  for (const candidate of [ref, `origin/${ref}`]) {
    try {
      return git(['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`])
    } catch {
      // tenta o próximo
    }
  }
  throw new Error(`ref não encontrado: ${ref}`)
}

/** Worktree de `side` no commit `sha`, com as dependências instaladas. */
function worktree(side: string, sha: string) {
  const dir = join(OUT, 'worktrees', side)
  if (existsSync(join(dir, '.git'))) git(['checkout', '--quiet', '--force', '--detach', sha], dir)
  else {
    git(['worktree', 'prune'])
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(join(OUT, 'worktrees'), { recursive: true })
    git(['worktree', 'add', '--quiet', '--detach', dir, sha])
  }
  console.log(`  pnpm install em ${dir}`)
  // Sem scripts: o prepare (husky) mexeria nos hooks do repositório.
  execFileSync('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--ignore-scripts', '--silent'], { cwd: dir, stdio: 'inherit' })
  return dir
}

type Side = { side: 'old' | 'new'; ref: string; port: number }

/** Captura uma versão (ou reaproveita a do mesmo commit). Devolve a pasta das imagens. */
async function capture(browser: Browser, { side, ref, port }: Side) {
  const local = ref === 'local'
  const sha = local ? null : resolve(ref)
  const images = join(OUT, `${side}-${label(ref)}`, locale)
  const keyFile = join(images, '.key')
  const key = `${sha}|${only?.join(',') ?? 'all'}`
  console.log(`${side}: ${ref}${sha ? ` (${sha.slice(0, 8)})` : ''}`)
  if (!local && !values.fresh && existsSync(keyFile) && readFileSync(keyFile, 'utf8') === key) {
    console.log('  mesmo commit: prints reaproveitados (--fresh refaz)')
    return images
  }
  rmSync(images, { recursive: true, force: true })
  const dir = local ? root : worktree(side, sha!)
  const server = await startDevServer(dir, port, join(OUT, `${side}-vite.log`))
  try {
    const failed = await takeShots(browser, server.url, locale, images, only)
    if (failed.length) console.log(`  falharam em ${side}: ${failed.join(', ')} (o roteiro pode não servir para essa versão)`)
  } finally {
    server.close()
  }
  if (!local) writeFileSync(keyFile, key)
  return images
}

/** Compara dois PNGs no navegador: quantos pixels mudam e o diff (mudanças em vermelho sobre o "antes" claro). */
async function compare(browser: Browser, a: Buffer, b: Buffer) {
  const page = await browser.newPage()
  try {
    return await page.evaluate(
      async ([a, b]) => {
        const load = (src: string) =>
          new Promise<HTMLImageElement>((done, fail) => {
            const img = new Image()
            img.onload = () => done(img)
            img.onerror = fail
            img.src = src
          })
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const width = Math.max(ia.width, ib.width)
        const height = Math.max(ia.height, ib.height)
        const pixels = (img: HTMLImageElement) => {
          const context = new OffscreenCanvas(width, height).getContext('2d')!
          context.drawImage(img, 0, 0)
          return context.getImageData(0, 0, width, height).data
        }
        const [pa, pb] = [pixels(ia), pixels(ib)]
        const canvas = new OffscreenCanvas(width, height)
        const context = canvas.getContext('2d')!
        const out = context.createImageData(width, height)
        let changed = 0
        for (let i = 0; i < pa.length; i += 4) {
          const delta =
            Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]) + Math.abs(pa[i + 3] - pb[i + 3])
          if (delta > 24) {
            changed++
            out.data.set([230, 0, 0, 255], i)
          } else {
            const gray = 255 - (255 - (pa[i] * 0.3 + pa[i + 1] * 0.59 + pa[i + 2] * 0.11)) * 0.25
            out.data.set([gray, gray, gray, 255], i)
          }
        }
        context.putImageData(out, 0, 0)
        const blob = await canvas.convertToBlob({ type: 'image/png' })
        const diff = await new Promise<string>((done) => {
          const reader = new FileReader()
          reader.onload = () => done(reader.result as string)
          reader.readAsDataURL(blob)
        })
        return { changed, diff: diff.slice(diff.indexOf(',') + 1) }
      },
      [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
    )
  } finally {
    await page.close()
  }
}

const html = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const browser = await launchBrowser()
try {
  const oldSide: Side = { side: 'old', ref: values.old, port: 5192 }
  const newSide: Side = { side: 'new', ref: values.new, port: 5193 }
  const [oldImages, newImages] = [await capture(browser, oldSide), await capture(browser, newSide)]

  const report = join(OUT, `old-${label(oldSide.ref)}-vs-new-${label(newSide.ref)}`, locale)
  rmSync(report, { recursive: true, force: true })
  const pngs = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')) : [])
  const names = [...new Set([...pngs(oldImages), ...pngs(newImages)])].sort()

  const sections: string[] = []
  const same: string[] = []
  const noise: string[] = []
  console.log(`\n${oldSide.ref} → ${newSide.ref} (${locale})`)
  for (const file of names) {
    const name = file.replace(/\.png$/, '')
    const [a, b] = [join(oldImages, file), join(newImages, file)]
    if (!existsSync(a) || !existsSync(b)) {
      const where = existsSync(a) ? oldSide.ref : newSide.ref
      console.log(`  ${name}: só em ${where}`)
      sections.push(`<h2>${html(name)} <small>só em ${html(where)}</small></h2>`)
      continue
    }
    const { changed, diff } = await compare(browser, readFileSync(a), readFileSync(b))
    if (!changed) {
      same.push(name)
      continue
    }
    if (changed < minPixels) {
      noise.push(`${name} (${changed})`)
      continue
    }
    console.log(`  ${name}: ${changed} pixels diferentes`)
    const dir = join(report, name)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'a.png'), readFileSync(a))
    writeFileSync(join(dir, 'b.png'), readFileSync(b))
    writeFileSync(join(dir, 'diff.png'), Buffer.from(diff, 'base64'))
    sections.push(
      `<h2>${html(name)} <small>${changed} pixels</small></h2><div class="row">` +
        ['a', 'b', 'diff']
          .map(
            (img, i) =>
              `<figure><figcaption>${['antes', 'depois', 'diff'][i]}</figcaption><a href="${name}/${img}.png"><img src="${name}/${img}.png"></a></figure>`,
          )
          .join('') +
        '</div>',
    )
  }
  if (noise.length) console.log(`  ruído (< ${minPixels} pixels): ${noise.join(', ')}`)
  if (same.length) console.log(`  iguais: ${same.join(', ')}`)

  mkdirSync(report, { recursive: true })
  const file = join(report, 'report.html')
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><title>visual:diff ${html(oldSide.ref)} → ${html(newSide.ref)}</title>
<style>body{font:14px system-ui;margin:24px;background:#f5f5f5}h2{margin:32px 0 8px}small{color:#888;font-weight:normal}
.row{display:flex;gap:12px;align-items:flex-start}figure{margin:0;flex:1}img{width:100%;border:1px solid #ccc;background:#fff}</style>
<h1>${html(oldSide.ref)} → ${html(newSide.ref)} <small>${locale}</small></h1>
${sections.join('\n') || '<p>Nenhuma diferença.</p>'}
${noise.length ? `<p><small>Ruído (&lt; ${minPixels} pixels): ${noise.map(html).join(', ')}</small></p>` : ''}
${same.length ? `<p><small>Iguais: ${same.map(html).join(', ')}</small></p>` : ''}`,
  )
  console.log(`\nRelatório: ${file}`)
  if (!values['no-open'] && !process.env.CI && process.platform === 'darwin') execFileSync('open', [file])
} finally {
  await browser.close()
}
