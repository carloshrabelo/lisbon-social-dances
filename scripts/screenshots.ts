// Prints do README (`pnpm screenshots [tela,tela…]`): pt-BR em docs/screenshots (README-PT.md) e en-US em
// docs/screenshots/en (README.md), com o mock e o relógio numa sexta às 18:00. Sobe o próprio Vite.
import { join } from 'node:path'
import { root } from './lib/app.ts'
import { launchBrowser, startDevServer, takeShots } from './lib/shots.ts'

const only = process.argv[2]?.split(',').filter(Boolean)
const server = await startDevServer(root, 5191, join(root, '.cache', 'screenshots-vite.log'))
const browser = await launchBrowser()
const failed: string[] = []
try {
  console.log('pt-BR → docs/screenshots')
  failed.push(...(await takeShots(browser, server.url, 'pt-BR', join(root, 'docs', 'screenshots'), only)))
  console.log('en-US → docs/screenshots/en')
  failed.push(...(await takeShots(browser, server.url, 'en-US', join(root, 'docs', 'screenshots', 'en'), only)))
} finally {
  await browser.close()
  server.close()
}
if (failed.length) {
  console.error(`Falharam: ${failed.join(', ')}`)
  process.exit(1)
}
