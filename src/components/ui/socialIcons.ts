// Ícones do Instagram e do Facebook (Phosphor, peso bold) para o que é montado no DOM, fora do React: os
// chips de @ do editor (descriptionDom) e os links da descrição nos detalhes (renderDescription). Os
// mesmos desenhos de InstagramLogoIcon e FacebookLogoIcon.

export type SocialIconKind = 'instagram' | 'facebook'

const PATH: Record<SocialIconKind, string> = {
  instagram:
    'M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,72a24,24,0,1,1,24-24A24,24,0,0,1,128,152ZM176,20H80A60.07,60.07,0,0,0,20,80v96a60.07,60.07,0,0,0,60,60h96a60.07,60.07,0,0,0,60-60V80A60.07,60.07,0,0,0,176,20Zm36,156a36,36,0,0,1-36,36H80a36,36,0,0,1-36-36V80A36,36,0,0,1,80,44h96a36,36,0,0,1,36,36ZM196,76a16,16,0,1,1-16-16A16,16,0,0,1,196,76Z',
  facebook:
    'M128,20A108,108,0,1,0,236,128,108.12,108.12,0,0,0,128,20Zm12,191.13V156h20a12,12,0,0,0,0-24H140V112a12,12,0,0,1,12-12h16a12,12,0,0,0,0-24H152a36,36,0,0,0-36,36v20H96a12,12,0,0,0,0,24h20v55.13a84,84,0,1,1,24,0Z',
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** O ícone da rede, decorativo (o nome da rede vai no texto ou no title de quem usa). */
export function socialIcon(kind: SocialIconKind, className = ''): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 256 256')
  svg.setAttribute('fill', 'currentColor')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', className)
  svg.dataset.social = kind
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', PATH[kind])
  svg.append(path)
  return svg
}
