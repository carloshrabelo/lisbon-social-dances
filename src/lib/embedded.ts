/** O site está dentro de um iframe (ex.: a agenda embutida no site da rádio, com ?external_theme). */
function isEmbedded() {
  try {
    return window.self !== window.top
  } catch {
    // Sem acesso ao topo: certamente outra página por fora.
    return true
  }
}

/**
 * View transitions na navegação do menu, só fora de iframe: num iframe de outra origem, o Chromium sem GPU (Linux do
 * CI) cai ("Target crashed") na transição; e o site embutido é pequeno, sem ganho com ela.
 */
export const navViewTransition = () => !isEmbedded()
