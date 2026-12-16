// Paleta Açúcar FM (<html data-palette="acucar">, cores e títulos em src/index.css): ligada pelo link ?theme=acucar
// (o site da rádio linka assim) e guardada só nesta aba (sessionStorage, chave PALETTE_KEY). Quem chega de fora sem o
// parâmetro (endereço digitado, link de outro site, aba nova) volta à paleta normal; recarregar e voltar/avançar
// mantêm. ?theme= com outro valor desliga. Tudo no script inline do index.html, antes do primeiro paint; o
// parâmetro sai da URL (links compartilhados não levam o tema). Com a paleta, o tema é sempre o claro, como no site
// da rádio, e o seletor de tema some.

/** Cor da barra do navegador/PWA (a do header, `--header`) em cada tema. Mesmos valores no index.html e no manifest. */
const THEME_COLOR = { light: '#ffffff', dark: '#131f24' } as const

/** A paleta Açúcar FM está ligada nesta página. */
export const isAcucarPalette = () => typeof document !== 'undefined' && document.documentElement.dataset.palette === 'acucar'

export const themeColor = (theme: 'light' | 'dark') => THEME_COLOR[theme]
