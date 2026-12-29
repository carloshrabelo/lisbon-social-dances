// Depois do prerender: desenha a imagem de compartilhamento (Open Graph, 1200×630) de cada evento, com os dados que ele
// deixou em dist/og-cards.json (src/seo/ogCard.ts). As cores e as fontes vêm do CSS do próprio build.
// Precisa do Chromium do Playwright, como o snapshot. Sem ele, ou se um desenho falhar, o arquivo é uma cópia da imagem
// geral: o endereço que está no HTML sempre existe.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { preview } from 'vite'
import { root } from './lib/app.ts'
import type { OgCard } from './lib/types.ts'

const outDir = join(root, 'dist')
const cardsFile = join(outDir, 'og-cards.json')
const SIZE = { width: 1200, height: 630 }

const cards = existsSync(cardsFile) ? (JSON.parse(readFileSync(cardsFile, 'utf8')) as OgCard[]) : []
// Só serve a este script: não vai para o site.
rmSync(cardsFile, { force: true })

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

const STYLE = `
  * { box-sizing: border-box; margin: 0 }
  body { width: 1200px; height: 630px; overflow: hidden; display: flex; flex-direction: column; padding: 60px 72px; color: #fff;
    background: radial-gradient(circle at 12% 0, #3a2173 0, #1b1245 45%, #0e0b2b 100%); font-family: 'Nunito Variable', sans-serif }
  .top { display: flex; gap: 20px; margin-bottom: 30px }
  .top span { border-radius: 20px; padding: 12px 28px; font-weight: 800; font-size: 38px; background: #6d3fd9; box-shadow: 0 6px 0 #4e2aa6 }
  .top .status { background: #c62828; box-shadow: 0 6px 0 #8e1b1b }
  h1 { font-family: 'Fredoka Variable', sans-serif; font-weight: 700; line-height: 1.15; padding-bottom: 6px; margin-bottom: 10px;
    overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2 }
  /* Sem data (link fixo): o nome desce para o meio. */
  h1:first-child { margin-top: 84px }
  .venue { flex-shrink: 0; font-size: 38px; font-weight: 700; line-height: 1.3; color: #d9d0ff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  .bottom { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: 32px }
  .chips { display: flex; flex-wrap: wrap; gap: 14px; max-height: 134px; overflow: hidden; padding-bottom: 4px }
  .chips span { border-radius: 22px; padding: 9px 24px; font-weight: 800; font-size: 30px; line-height: 1.35; box-shadow: 0 4px 0 #0006 }
  .site { display: flex; align-items: center; gap: 16px; font-family: 'Fredoka Variable', sans-serif; font-weight: 600; font-size: 30px }
  .site img { width: 92px; height: 92px; border-radius: 50% }`

const body = ({ title, when, status, venue, chips }: OgCard) => `
  ${when || status ? `<div class="top">${when ? `<span>${escape(when)}</span>` : ''}${status ? `<span class="status">${escape(status)}</span>` : ''}</div>` : ''}
  <h1>${escape(title)}</h1>
  ${venue ? `<p class="venue">${escape(venue)}</p>` : ''}
  <div class="bottom">
    <div class="chips">${chips.map(({ label, className }) => `<span class="${className}">${escape(label)}</span>`).join('')}</div>
    <div class="site"><img src="/pwa-512x512.png" alt="">lisbondance.com</div>
  </div>`

const target = (card: OgCard) => join(outDir, card.path)
for (const card of cards) {
  mkdirSync(dirname(target(card)), { recursive: true })
  copyFileSync(join(outDir, 'og-image.jpg'), target(card))
}

if (cards.length > 0) {
  const server = await preview({ root, logLevel: 'warn', preview: { port: 0, host: '127.0.0.1' } })
  try {
    const { chromium } = await import('@playwright/test')
    const browser = await chromium.launch()
    try {
      const origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? ''
      const css = readdirSync(join(outDir, 'assets')).filter((file) => file.endsWith('.css'))
      const page = await browser.newPage({ viewport: SIZE, colorScheme: 'light' })
      // Uma página vazia na origem do site, para usar o CSS, as fontes e a logo dele.
      await page.route('**/og-card', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html>${css.map((file) => `<link rel="stylesheet" href="/assets/${file}">`).join('')}<style>${STYLE}</style><body></body>`,
        }),
      )
      await page.goto(`${origin}/og-card`)
      let drawn = 0
      for (const card of cards) {
        try {
          await page.evaluate(async (html) => {
            document.body.innerHTML = html
            const title = document.querySelector('h1')!
            // O maior tamanho em que o nome cabe em duas linhas; no menor, reticências.
            const fits = async (size: number) => {
              title.style.fontSize = `${size}px`
              await document.fonts.ready
              return title.scrollHeight <= title.clientHeight + 1 && title.offsetHeight <= 210
            }
            for (let size = 128; size >= 64 && !(await fits(size)); size -= 8);
            await Promise.all([...document.images].map((image) => image.decode()))
          }, body(card))
          await page.screenshot({ path: target(card), type: 'jpeg', quality: 82 })
          drawn++
        } catch (error) {
          copyFileSync(join(outDir, 'og-image.jpg'), target(card))
          console.warn(
            `og-images: ${card.path} com a imagem geral (${error instanceof Error ? error.message.split('\n')[0] : String(error)}).`,
          )
        }
      }
      console.log(`og-images: ${drawn} de ${cards.length} imagens de compartilhamento desenhadas.`)
    } finally {
      await browser.close()
    }
  } catch (error) {
    console.warn(
      `og-images: Chromium indisponível (${error instanceof Error ? error.message.split('\n')[0] : String(error)}); eventos com a imagem geral.`,
    )
  } finally {
    await server.close()
  }
}
