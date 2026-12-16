// Paleta alternativa (ff:acucar): <html data-palette="acucar"> troca as cores e a fonte dos títulos (src/index.css).
// O script inline do index.html aplica no carregamento; aqui, quando o switch do /lab muda.

/** Cor da barra do navegador/PWA (a do header, `--header`) em cada tema, com e sem a paleta. */
const THEME_COLOR = {
  default: { light: '#ffffff', dark: '#131f24' },
  acucar: { light: '#ffffff', dark: '#1c1426' },
} as const

const paletteOf = () => (document.documentElement.dataset.palette === 'acucar' ? 'acucar' : 'default')

/** Cor da barra do navegador para o tema, na paleta atual. */
export const themeColor = (theme: 'light' | 'dark') => THEME_COLOR[paletteOf()][theme]

/** Liga ou desliga a paleta Açúcar FM na página aberta. */
export function applyAcucarPalette(enabled: boolean) {
  const root = document.documentElement
  if (enabled) root.dataset.palette = 'acucar'
  else delete root.dataset.palette
  const theme = root.dataset.theme === 'dark' ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor(theme))
}
