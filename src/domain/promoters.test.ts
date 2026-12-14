import { describe, expect, it } from 'vitest'
import { extractPromoters, namedPeople, roleOf } from './promoters'

const handles = (html: string) => extractPromoters(html).mentions.map((mention) => mention.handle)

describe('extractPromoters', () => {
  it('pega @perfis e links do Instagram, sem repetir, na ordem', () => {
    const html =
      'Noite com @Tropicavana.Bar e DJ @djay.marto.<br>Mais: <a href="https://www.instagram.com/tropicavana_bar/">insta</a> e @tropicavana.bar'
    expect(handles(html)).toEqual(['tropicavana.bar', 'djay.marto', 'tropicavana_bar'])
  })

  it('ignora e-mails e links de post/reel', () => {
    const html = 'Info: geral@escola.pt — https://www.instagram.com/p/ABC123/ e https://instagram.com/reel/XYZ'
    expect(handles(html)).toEqual([])
  })

  it('papel de cada menção pelo contexto (exemplos reais)', () => {
    const html = [
      'Only Cuban arrives at @copoalto',
      '10:30–11:30 | Partner Work — Fernanda Parra @la.ferp4rra',
      '🎧 DJ Dani Bahamondes @dani.bahamondes_ from Chile',
      'Workshop de TIMBA A PAR com @dcasty e @orobertoval',
      '🌅 Venue - Open-air terrace in @oliva_lisboa',
      'DJs: ⚫ Djay Marto | @djay.marto 🟡 DJ r1do | @djr1do',
      'Envia DM para: @dancersclub.lx @carlarendall',
      'Mais info: @only.cubancl @dalemamboeuropa',
    ].join('<br>')
    expect(extractPromoters(html).mentions).toEqual([
      { handle: 'copoalto', role: 'venue' },
      { handle: 'la.ferp4rra', role: 'teacher' },
      { handle: 'dani.bahamondes_', role: 'dj' },
      { handle: 'dcasty', role: 'teacher' },
      { handle: 'orobertoval', role: 'teacher' },
      { handle: 'oliva_lisboa', role: 'venue' },
      { handle: 'djay.marto', role: 'dj' },
      { handle: 'djr1do', role: 'dj' },
      { handle: 'dancersclub.lx', role: 'other' },
      { handle: 'carlarendall', role: 'other' },
      { handle: 'only.cubancl', role: 'promoter' },
      { handle: 'dalemamboeuropa', role: 'promoter' },
    ])
  })

  it('bloco "Mais info:" com um @ por linha (formato do calendário)', () => {
    const text = 'Mais info: \n@salsaconsol\n@almacalena.lisboa\n\nTuas as doações… com @outro.perfil'
    expect(extractPromoters(text).mentions).toEqual([
      { handle: 'salsaconsol', role: 'promoter' },
      { handle: 'almacalena.lisboa', role: 'promoter' },
      { handle: 'outro.perfil', role: 'other' },
    ])
  })

  it('bloco "Mais info:" com linha em branco e link de perfil', () => {
    const text = 'Mais info: \n\nhttps://www.instagram.com/miragelounge.odivelas/?hl=en\n\n✅️ Kizomba Team no @mirage.x'
    expect(extractPromoters(text).mentions).toEqual([
      { handle: 'miragelounge.odivelas', role: 'promoter' },
      { handle: 'mirage.x', role: 'venue' },
    ])
  })

  it('texto logo depois de "Mais info:" encerra o bloco', () => {
    const text = 'Mais info: \n\nHello! Come to our workshop with @teacher.x'
    expect(extractPromoters(text).mentions).toEqual([{ handle: 'teacher.x', role: 'teacher' }])
  })

  it('lista de @ um por linha herda o papel da linha de cima', () => {
    const text = 'DJs convidados a garantir o melhor ambiente\n@djmacalak\n@diogopto\n@paulofilipe77\n\nObrigado @casa.x'
    expect(extractPromoters(text).mentions.map((mention) => mention.role)).toEqual(['dj', 'dj', 'dj', 'other'])
  })

  it('@ na mesma linha, abaixo da dica (exemplo real)', () => {
    const text = '🎧 DJs convidados a garantir o melhor ambiente\n@djmacalak @diogopto @paulofilipe77\n🍹 Pista'
    expect(extractPromoters(text).mentions.map((mention) => mention.role)).toEqual(['dj', 'dj', 'dj'])
  })

  it('"Mais info" vence outro papel no mesmo evento', () => {
    const html = 'Festa com DJ @dj.x<br>Mais info: @dj.x'
    expect(extractPromoters(html).mentions).toEqual([{ handle: 'dj.x', role: 'promoter' }])
  })

  it.each([
    ['👥 Organization: WCS Portugal', 'WCS Portugal'],
    [
      'A community event organised by Portugal Social Events & International Friends Lisbon.',
      'Portugal Social Events & International Friends Lisbon',
    ],
    ['🤝 Com o apoio da Junta e organização da Animatudo Eventos.', 'Animatudo Eventos'],
    ['Organizado pela Embaixada da República Dominicana', 'Embaixada da República Dominicana'],
  ])('organização: %s', (text, organizedBy) => {
    expect(extractPromoters(text).organizedBy).toBe(organizedBy)
  })

  it('sem descrição', () => {
    expect(extractPromoters(undefined)).toEqual({ mentions: [], named: [] })
  })
})

describe('roleOf', () => {
  it.each([
    ['x', 'More info: ', 'promoter'],
    ['x', '+ Info: ', 'promoter'],
    ['djmacalak', 'DJs convidados a garantir o melhor ambiente ', 'dj'],
    ['paulofilipe77', 'DJs convidados a garantir o melhor ambiente @djmacalak @diogopto ', 'dj'],
    ['x', 'Where: ', 'venue'],
    ['x', 'junto ao ', 'venue'],
    ['x', '💃 09:30–10:30 | Foundations — Sofi Sartori ', 'teacher'],
    ['x', '❤️ This event is also a special farewell for ', 'other'],
  ] as const)('%s / %s', (handle, before, role) => {
    expect(roleOf(handle, before)).toBe(role)
  })
})

describe('namedPeople', () => {
  const names = (text: string) => namedPeople(text).map(({ name, role, start, end }) => `${name}:${role}:${text.slice(start, end)}`)

  it('DJs pelo nome, em volta de "DJ", até o separador', () => {
    expect(names('🎶 Ray DJ Music – Pista Bachata\n🎶 DJ Duarte Ferreira – Pista Salsa\n🎶 DJ Rigueira – Pista Africanas')).toEqual([
      'Ray DJ Music:dj:Ray DJ Music',
      'Duarte Ferreira:dj:DJ Duarte Ferreira',
      'Rigueira:dj:DJ Rigueira',
    ])
  })

  it('listas de professores e DJs; dupla com "&" fica junta', () => {
    expect(names('Professores: Marta, Xénia, Edu & Brave\nDJs: Ana e Rui')).toEqual([
      'Marta:teacher:Marta',
      'Xénia:teacher:Xénia',
      'Edu & Brave:teacher:Edu & Brave',
      'Ana:dj:Ana',
      'Rui:dj:Rui',
    ])
  })

  it('"Nome — Resident DJ": o nome antes do travessão; função e playlist não são nomes', () => {
    expect(names('Nuno Melo — Resident DJ\nJosé Tavares — Guest DJ\nDJ: Alejandro Laguna and Guests\nDJ: Playlist TNIA')).toEqual([
      'Nuno Melo:dj:Nuno Melo',
      'José Tavares:dj:José Tavares',
      'Alejandro Laguna:dj:Alejandro Laguna',
    ])
  })

  it('estilos e palavras de programação não são nome', () => {
    expect(
      names(
        'DJ Dani Bahamondes Salsa\nDJs: Salsa, Bachata, Ana\nDJ Performance\nDJ Tudo\n22 PM DJ\nPM — DJ\nCuban Salsa Party DJ\nNosso DJ\nDJ H',
      ),
    ).toEqual(['Dani Bahamondes:dj:DJ Dani Bahamondes', 'Ana:dj:Ana'])
  })

  it('sem nome, com @ ou só a palavra: nada', () => {
    expect(names('🎧 DJ Oksi @ksuh_oh\nDJs convidados\nCom DJ\nDJs: @a @b\nmúsica com dj residente')).toEqual([])
  })

  it('nome como rótulo do @ ("DJ Ray (@raydjmusic)"): o perfil já diz quem é', () => {
    expect(names('Som com DJ Ray (@raydjmusic) e DJ Di Love ( @diogopto )')).toEqual([])
  })

  it('extractPromoters junta os nomes, sem repetição', () => {
    expect(extractPromoters('DJ Rigueira – Pista Afro\nMais tarde DJ Rigueira de novo').named).toEqual([{ name: 'Rigueira', role: 'dj' }])
  })

  it('não são nomes: DJ na ponta, conector no fim, palavras grudadas, programação', () => {
    const names = (text: string) => namedPeople(text).map(({ name }) => name)
    expect(names('Especial DJ hoje')).toEqual([])
    expect(names('Até Terça Dj')).toEqual([])
    expect(names('DJ CABELINHO DOS')).toEqual([])
    expect(names('DJ Márcio KazukutaPassada')).toEqual([])
    expect(names('DJs: Line Up, World Music, Trio')).toEqual([])
    expect(names('🎶 Ray DJ Music')).toEqual(['Ray DJ Music'])
    expect(names('🎶 DJ Duarte Ferreira')).toEqual(['Duarte Ferreira'])
  })
})
