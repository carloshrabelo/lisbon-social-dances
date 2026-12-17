// Tema externo Açúcar FM (<html data-palette="acucar">, cores e títulos em src/index.css): o site da rádio embute a
// agenda num iframe com ?external_theme=acucar. Só vale dentro de um iframe (window.self !== window.top); aberto
// direto, o parâmetro é ignorado e vale o tema da pessoa. Fica guardado só nesta aba (sessionStorage,
// 'external_theme'): recarregar e navegar dentro do site mantêm; chegar de fora sem o parâmetro desliga, e
// ?external_theme= com outro valor também. Tudo no script inline do index.html, antes do primeiro paint; o parâmetro
// sai da URL. Com o tema externo, o app fica sempre no claro, como o site da rádio, e somem o seletor de tema
// (Sobre), os atalhos de dia e o botão flutuante de exportar (agenda) e o aviso e o card (Sobre) de instalar o app.

/** Cor da barra do navegador/PWA (a do header, `--header`) em cada tema. Mesmos valores no index.html e no manifest. */
const THEME_COLOR = { light: '#ffffff', dark: '#131f24' } as const

/** A paleta Açúcar FM está ligada nesta página. */
export const isAcucarPalette = () => typeof document !== 'undefined' && document.documentElement.dataset.palette === 'acucar'

export const themeColor = (theme: 'light' | 'dark') => THEME_COLOR[theme]
