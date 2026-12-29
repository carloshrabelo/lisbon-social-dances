// Imagem da página /install: o ícone na tela inicial de um celular e o app aberto em outro, em português e em inglês.
// O app é o de verdade, com os eventos do mock; rodar de novo (`pnpm install:image`) quando a cara da agenda mudar.
// Usa os prints de lib/shots.ts, como o `pnpm screenshots`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './lib/app.ts'
import { launchBrowser, startDevServer, takeShots } from './lib/shots.ts'

const outDir = join(root, 'src/assets/install')
const LANGS = { pt: 'pt-BR', en: 'en-US' } as const
/** Print do app (o `mobile` de lib/shots.ts, sem a barra de status) e tamanho da imagem pronta, usado em src/pages/Install.tsx. */
const SCREEN = { width: 390, height: 844 }
const SIZE = { width: 900, height: 980 }

const pngUrl = (file: string) => `data:image/png;base64,${readFileSync(file).toString('base64')}`
const icon = pngUrl(join(root, 'public/pwa-512x512.png'))

const page = (screen: string) => `<!doctype html><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0 }
  body { width: ${SIZE.width}px; height: ${SIZE.height}px; position: relative; font-family: system-ui, sans-serif }
  .phone { position: absolute; width: 414px; height: 912px; border: 12px solid #17152b; border-radius: 58px; overflow: hidden;
    background: #fff; box-shadow: 0 0 0 2px #4a4570, 0 18px 40px #0005 }
  .status { height: 44px; padding: 0 28px; display: flex; align-items: center; justify-content: space-between; font-weight: 700; font-size: 16px; color: #2b2b2b }
  .status i { width: 26px; height: 13px; border: 2px solid currentcolor; border-radius: 4px; padding: 1px }
  .status i::before { content: ''; display: block; height: 100%; width: 75%; background: currentcolor }
  .app { left: 454px; top: 20px }
  .app img { display: block; width: ${SCREEN.width}px; height: ${SCREEN.height}px }
  .home { left: 32px; top: 56px; background: linear-gradient(165deg, #6d3fd9, #3a2173 55%, #1b1245) }
  .home .status { color: #fff }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 30px 20px; padding: 34px 26px }
  .grid span { aspect-ratio: 1; border-radius: 17px; background: #ffffff2b }
  .grid .own { grid-column: 1 / 3; grid-row: 3 / 5; aspect-ratio: auto; background: none; border-radius: 0; text-align: center; color: #fff; font-weight: 700; font-size: 21px }
  .own img { display: block; width: 100%; border-radius: 36px; margin-bottom: 9px; background: #fff; box-shadow: 0 0 0 6px #fff, 0 10px 28px #0007 }
  .dock { position: absolute; left: 16px; right: 16px; bottom: 18px; border-radius: 32px; background: #ffffff24; padding: 16px 14px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px }
  .dock span { aspect-ratio: 1; border-radius: 17px; background: #ffffff3d }
</style>
<div class="phone home"><div class="status">20:30<i></i></div>
  <div class="grid">${'<span></span>'.repeat(8)}<span class="own"><img src="${icon}">Lisbon Dance</span>${'<span></span>'.repeat(4)}</div>
  <div class="dock">${'<span></span>'.repeat(4)}</div></div>
<div class="phone app"><div class="status">20:30<i></i></div><img src="${screen}"></div>`

const shotsDir = join(root, '.cache', 'install-image')
const server = await startDevServer(root, 5192, join(root, '.cache', 'install-image-vite.log'))
const browser = await launchBrowser()
try {
  mkdirSync(outDir, { recursive: true })
  for (const [lang, locale] of Object.entries(LANGS)) {
    const failed = await takeShots(browser, server.url, locale, join(shotsDir, lang), ['mobile'])
    if (failed.length) throw new Error(`a agenda em ${locale} não foi fotografada`)
    const canvas = await browser.newPage({ viewport: SIZE })
    await canvas.setContent(page(pngUrl(join(shotsDir, lang, 'mobile.png'))))
    await canvas.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    const png = `data:image/png;base64,${(await canvas.screenshot({ omitBackground: true })).toString('base64')}`
    // O Playwright não grava WebP: converte no próprio navegador.
    const webp = await canvas.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      const target = document.createElement('canvas')
      target.width = image.width
      target.height = image.height
      target.getContext('2d')!.drawImage(image, 0, 0)
      return target.toDataURL('image/webp', 0.85)
    }, png)
    const bytes = Buffer.from(webp.split(',')[1], 'base64')
    writeFileSync(join(outDir, `phone-${lang}.webp`), bytes)
    console.log(`src/assets/install/phone-${lang}.webp: ${Math.round(bytes.length / 1024)} KB`)
    await canvas.close()
  }
} finally {
  await browser.close()
  server.close()
}
