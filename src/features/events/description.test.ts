// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { friendlyLinkText, profileLabel, renderDescription } from './description'

const labels = { instagramPost: 'Ver no Instagram' }
const render = (raw: string) => renderDescription(raw, labels)
const anchors = (html: string) => {
  const div = document.createElement('div')
  div.innerHTML = html
  return [...div.querySelectorAll('a')].map((a) => ({ text: a.textContent, href: a.getAttribute('href') }))
}

describe('renderDescription', () => {
  it('tira a linha que só repete um link já citado e junta linhas em branco', () => {
    const html = renderDescription('Mais info:\n@tropicavana_bar\n\n\n\n@tropicavana_bar\nVeja @tropicavana_bar hoje', labels)
    expect(html.match(/instagram\.com\/tropicavana_bar/g)).toHaveLength(2) // a linha solta repetida sai; a frase fica
    expect(html).not.toMatch(/(<br>\s*){3,}/)
  })

  it('texto puro: quebras de linha viram <br> e URLs viram links curtos em nova aba', () => {
    const html = render('Mais info:\nhttps://linktr.ee/lisbonwestiefest.')
    expect(html).toBe(
      'Mais info:<br><a href="https://linktr.ee/lisbonwestiefest" target="_blank" rel="noopener noreferrer" title="https://linktr.ee/lisbonwestiefest">linktr.ee/lisbonwestiefest</a>.',
    )
  })

  it('caso do print: @perfis viram links e a publicação do Instagram vira "Ver no Instagram"', () => {
    const html = render(
      'Mais info:\n@dance.com.gabriel\n@sambadegafieiralisboa\n\nhttps://www.instagram.com/p/DayCYMcIx2g/?igsh=MW9qZnd2emN0bm1rZQ==',
    )
    expect(anchors(html)).toEqual([
      { text: '@dance.com.gabriel', href: 'https://www.instagram.com/dance.com.gabriel/' },
      { text: '@sambadegafieiralisboa', href: 'https://www.instagram.com/sambadegafieiralisboa/' },
      { text: 'Ver no Instagram', href: 'https://www.instagram.com/p/DayCYMcIx2g/?igsh=MW9qZnd2emN0bm1rZQ==' },
    ])
  })

  it('"Nome (@perfil)" vira um link só, com o nome; palavras de papel ficam fora', () => {
    const html = render(
      'Som com DJ Ray (@raydjmusic) hoje\nAula com Tanya Kuzmenko (@tetiana__kuzmenko)\nMais info: Espaço Baião (@espacobaiao)',
    )
    expect(anchors(html)).toEqual([
      { text: 'DJ Ray', href: 'https://www.instagram.com/raydjmusic/' },
      { text: 'Tanya Kuzmenko', href: 'https://www.instagram.com/tetiana__kuzmenko/' },
      { text: 'Espaço Baião', href: 'https://www.instagram.com/espacobaiao/' },
    ])
    const div = document.createElement('div')
    div.innerHTML = html
    expect(div.textContent).toBe('Som com DJ Ray hojeAula com Tanya KuzmenkoMais info: Espaço Baião')
    expect(div.querySelector('a')?.title).toBe('@raydjmusic')
    expect(div.querySelector('a svg')).not.toBeNull()
  })

  it('e-mail não vira perfil; ponto final não entra no @', () => {
    expect(anchors(render('Contato: tropicodedanca@gmail.com'))).toEqual([])
    expect(anchors(render('Siga @lisbonwestiefest.'))).toEqual([
      { text: '@lisbonwestiefest', href: 'https://www.instagram.com/lisbonwestiefest/' },
    ])
  })

  it('os estilos reconhecidos viram tags com a cor do gênero; nos links e @perfis, não', () => {
    const div = document.createElement('div')
    div.innerHTML = render('Aula de salsa e festa de Kizomba com @bachata_lx\nhttps://site.pt/zouk')
    const tags = [...div.querySelectorAll('span.rounded-md')].map((span) => span.textContent)
    expect(tags).toEqual(['salsa', 'Kizomba'])
    expect(div.textContent).toContain('Aula de salsa e festa de Kizomba com @bachata_lx')
  })

  it('links do Instagram e do Facebook ganham o ícone da rede; os outros e o "Ver no Instagram", não', () => {
    const div = document.createElement('div')
    div.innerHTML = render(
      '@ahistoryofswing https://www.facebook.com/lisbonswing https://www.eventbrite.com/e/x https://www.instagram.com/p/abc/',
    )
    const icons = [...div.querySelectorAll('a')].map((a) => a.querySelector('svg')?.dataset.social ?? '-')
    expect(icons).toEqual(['instagram', 'facebook', '-', '-'])
    expect(div.querySelector('a')?.textContent).toBe('@ahistoryofswing')
  })

  it('link repetido entre parênteses sai; a hashtag vira o link', () => {
    const div = document.createElement('div')
    div.innerHTML = render(
      'Redes: @dancasdomundo.eu (https://www.instagram.com/dancasdomundo.eu/)\n#danceparty (https://www.instagram.com/explore/tags/danceparty/) #salsa',
    )
    expect(div.textContent).toBe('Redes: @dancasdomundo.eu#danceparty #salsa')
    expect(anchors(div.innerHTML)).toEqual([
      { text: '@dancasdomundo.eu', href: 'https://www.instagram.com/dancasdomundo.eu/' },
      { text: '#danceparty', href: 'https://www.instagram.com/explore/tags/danceparty/' },
    ])
  })

  it('DJs e professores citados pelo nome ficam em destaque; "Africanas" vira a tag Afro', () => {
    const div = document.createElement('div')
    div.innerHTML = render('🎶 DJ Duarte Ferreira – Pista Salsa\n🎶 DJ Rigueira – Pista Africanas\nProfessores: Marta, Xénia')
    expect([...div.querySelectorAll('[data-person]')].map((span) => `${span.textContent}:${(span as HTMLElement).dataset.person}`)).toEqual(
      ['DJ Duarte Ferreira:dj', 'DJ Rigueira:dj', 'Marta:teacher', 'Xénia:teacher'],
    )
    expect([...div.querySelectorAll('span.rounded-md:not([data-person])')].map((span) => span.textContent)).toEqual(['Salsa', 'Africanas'])
  })

  it('nome ligado a um perfil no diretório vira link do Instagram', () => {
    const div = document.createElement('div')
    div.innerHTML = render('🎶 Ray DJ Music – Pista Bachata')
    const link = div.querySelector('a[data-person]') as HTMLAnchorElement
    expect(link.textContent).toBe('Ray DJ Music')
    expect(link.href).toBe('https://www.instagram.com/raydjmusic/')
    expect(link.querySelector('svg')).not.toBeNull()
  })

  it('nome ligado: o nome completo do perfil; como DJ, com "DJ " na frente', () => {
    const tanya = { name: 'Tanya Kuzmenko' }
    expect(profileLabel('DJ Tanya', tanya)).toBe('DJ Tanya Kuzmenko')
    expect(profileLabel('Tanya', tanya)).toBe('Tanya Kuzmenko')
    expect(profileLabel('Ray DJ Music', { name: 'Ray DJ Music' })).toBe('Ray DJ Music')
    expect(profileLabel('DJ Ray', { name: 'Ray DJ Music' })).toBe('Ray DJ Music')
    expect(profileLabel('DJ Fulano', {})).toBe('DJ Fulano')
    // Nome de DJ diferente: como DJ, ele; como professor, o nome.
    const ornelas = { name: 'Ricardo Ornelas', djName: 'Ornelas' }
    expect(profileLabel('DJ Ricardo Ornelas', ornelas)).toBe('DJ Ornelas')
    expect(profileLabel('Ornelas', ornelas, 'dj')).toBe('Ornelas')
    expect(profileLabel('Ornelas', ornelas, 'teacher')).toBe('Ricardo Ornelas')
    const div = document.createElement('div')
    div.innerHTML = render('🎶 DJ Tanya – Pista Kizomba<br>Professores: Tanya, Marta')
    expect([...div.querySelectorAll('a[data-person]')].map((link) => link.textContent)).toEqual(['DJ Tanya Kuzmenko', 'Tanya Kuzmenko'])
  })

  it('remove scripts, handlers e javascript:', () => {
    const html = render('<p onclick="x()">oi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>')
    expect(html).not.toMatch(/script|onclick|javascript:/)
    expect(html).toContain('<p>oi</p>')
  })

  it('não duplica links que já são <a>; link com texto próprio mantém o texto', () => {
    const html = render('<a href="https://a.com">Bilhetes</a>')
    expect(anchors(html)).toEqual([{ text: 'Bilhetes', href: 'https://a.com' }])
    expect(html).toContain('target="_blank"')
  })

  it('mantém entidades como texto', () => {
    expect(render('GO&amp;DANCE')).toBe('GO&amp;DANCE')
  })
})

describe('friendlyLinkText', () => {
  it.each([
    ['https://www.instagram.com/p/DayCYMcIx2g/?igsh=xyz', 'Ver no Instagram'],
    ['https://www.instagram.com/reel/abc/', 'Ver no Instagram'],
    ['https://www.instagram.com/freedomdance.events/', '@freedomdance.events'],
    ['https://linktr.ee/lisbonwestiefest', 'linktr.ee/lisbonwestiefest'],
    ['https://www.goandance.com/en/event/8574/tropical-oporto-dance-congress', 'goandance.com/…'],
    ['https://pasdedeux.pt/', 'pasdedeux.pt'],
  ])('%s → %s', (href, expected) => {
    expect(friendlyLinkText(href, labels)).toBe(expected)
  })
})
