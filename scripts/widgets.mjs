// Os widgets que mudam todo dia. A lista "mostrar", em conteudo.json, liga e desliga cada um.
// Para criar um novo: faça uma função como as daqui, dê a ela uma altura em ALTURAS e um texto em ALT,
// e coloque o nome em linhasDeWidgets e na lista de desenhos do gerar-perfil.mjs.
import { COR, contador, medir, n, risco } from './desenho.mjs'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const plural = (v, um, varios) => (v === 1 ? um : varios)
const numero = (v) => v.toLocaleString('pt-BR')
const data = (d) => `${+d.slice(8)} de ${MESES_LONGOS[+d.slice(5, 7) - 1]}`

// Sequência e semana dividem a mesma fatia: lado a lado no computador, uma embaixo da outra no celular.
const noRitmo = (mostrar) => ['sequencia', 'semana'].filter((id) => mostrar.includes(id))
export const linhasDeWidgets = (mostrar) => ['mapa', 'ritmo', 'ultima'].filter((id) => (id === 'ritmo' ? noRitmo(mostrar).length : mostrar.includes(id)))
export const ALTURAS = {
  larga: (id) => ({ mapa: 296, ritmo: 330, ultima: 200 })[id],
  estreita: (id, mostrar) => ({ mapa: 428, ritmo: 330 * noRitmo(mostrar).length, ultima: 214 })[id],
}
// Texto alternativo: é o que o leitor de tela fala, então descreva o que a imagem mostra.
export const ALT = {
  mapa: (W) => `${W.mapa.titulo}: um traço para cada dia dos últimos 12 meses, mais forte quando contribuí mais.`,
  ritmo: (W) => noRitmo(W.mostrar).map((id) => ({
    sequencia: `${W.sequencia.titulo}: meus dias seguidos de contribuição, ao lado do recorde.`,
    semana: `${W.semana.titulo}: contribuições no GitHub por dia da semana, nos últimos 12 meses, com a soma total.`,
  })[id]).join(' '),
  ultima: (W) => `${W.ultima.titulo}: o projeto público em que mexi por último.`,
}
export const FUNDO_WIDGETS = {
  larga: {
    mapa: [['e', 690, 10, 1.3, 0.24], ['d', -30, 190, 1.4, 0.2]],
    ritmo: [['c', 330, 210, 1.3, 0.16], ['a', -70, 0, 1.3, 0.16]],
    ultima: [['b', 560, 20, 1.5, 0.24], ['d', 30, 70, 1.4, 0.2]],
  },
  estreita: {
    mapa: [['e', 270, 6, 1.2, 0.24], ['c', -40, 300, 1.2, 0.18]],
    ritmo: [['d', 230, 210, 1.3, 0.18], ['a', -60, 360, 1.3, 0.16]],
    ultima: [['b', 190, 20, 1.3, 0.24], ['d', -20, 110, 1.2, 0.2]],
  },
}

// Golpe: corte de espada em meia-lua, afiado nas duas pontas, com a altura exata do valor.
const INC = 0.35
const arco = (h, b) => `${n((h * INC) / 2 + b * 0.94)} ${n(-h / 2 + b * 0.33)}`
const golpe = (h, e) => `M0 0Q${arco(h, e * 0.5)} ${n(h * INC)} ${n(-h)}Q${arco(h, e * 2.3)} 0 0Z`
const rastro = (h, e) => `M${n(e * 0.5)} ${n(-h * 0.06)}Q${arco(h, e * 2.62)} ${n(h * INC * 0.9)} ${n(-h * 0.8)}Q${arco(h, e * 2.9)} ${n(e * 0.5)} ${n(-h * 0.06)}Z`

const tituloCheio = (f, M, texto, aperto = 1) =>
  f.titulo(texto.toUpperCase(), { x: M.L / 2, y: M.larga ? 66 : 60, tam: (M.larga ? 34 : 26) * aperto, folga: (M.larga ? 13 : 7) * aperto, inicio: 0.3, max: M.L - 70 })

// ---------- mapa do ano ----------

export function mapa(M, r, C) {
  const total = numero(r.totalAno), ativos = r.ano.filter((d) => d.total > 0)
  const pico = r.ano.reduce((a, b) => (b.total > a.total ? b : a))
  const frase = `${total} ${plural(r.totalAno, 'contribuição', 'contribuições')} em ${ativos.length} ${plural(ativos.length, 'dia', 'dias')}.` +
    (pico.total ? ` O mais forte foi ${data(pico.data)}, com ${numero(pico.total)}.` : '')
  const f = M.nova('mapa', `${C.mapa.titulo}. ${frase}`), W = M.larga
  tituloCheio(f, M, C.mapa.titulo)
  f.lascas(W ? 6 : 5, 0.35)

  // Quatro forças de traço. Separo pelos quartis dos seus dias ativos, então o mapa funciona com 50 ou 5.000 contribuições.
  const ordem = ativos.map((d) => d.total).sort((a, b) => a - b)
  const corte = [0.25, 0.5, 0.75].map((q) => ordem[Math.floor(q * (ordem.length - 1))] ?? 0)
  const forca = (v) => corte.filter((c) => v > c).length
  const passo = W ? 13.6 : 12.9, blocos = W ? 1 : 2, x0 = W ? 846 - 44 - 53 * passo : 34
  const primeiro = new Date(r.ano[0].data).getUTCDay(), colunas = Math.ceil((r.ano.length + primeiro) / 7)
  const porBloco = Math.ceil(colunas / blocos), altBloco = 7 * passo + 42, y0 = W ? 116 : 112
  const variantes = 3
  for (let k = 0; k < 4; k++) for (let v = 0; v < variantes; v++) {
    const c = passo * [0.44, 0.62, 0.82, 1.04][k], e = passo * [0.13, 0.2, 0.29, 0.4][k], j = () => (f.sorte() - 0.5) * e * 0.8
    const px = c * 0.36, py = c * 0.5
    f.defs.push(`<path id="dia${k}${v}" d="M${n(-px)} ${n(py)}L${n(-px * 0.5 - e * 0.5 + j())} ${n(py * 0.35)}L${n(px * 0.35 - e * 0.45)} ${n(-py * 0.55 + j())}L${n(px)} ${n(-py)}L${n(px * 0.55 + e * 0.5 + j())} ${n(-py * 0.3)}L${n(-px * 0.3 + e * 0.5)} ${n(py * 0.6 + j())}Z"/>`)
  }
  f.estilo('mapa', `@keyframes pinta{from{opacity:0;transform:translate(7px,-10px)}}
@keyframes passa{0%,6%,100%{opacity:1}3%{opacity:.4}}
.mc{animation:pinta .45s cubic-bezier(.2,.8,.2,1) var(--e) backwards,passa 16s ease-in-out calc(var(--e) + 4s) infinite}
@keyframes hoje{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.35);opacity:.25}}
.hj{animation:hoje 2.6s ease-in-out infinite}`)
  let vazios = '', mesAntes = r.ano[0].data.slice(5, 7)
  const grupos = Array.from({ length: colunas }, () => '')
  r.ano.forEach((d, i) => {
    const c = Math.floor((i + primeiro) / 7), l = (i + primeiro) % 7, b = Math.floor(c / porBloco)
    const x = x0 + (c % porBloco) * passo + passo / 2, y = y0 + b * altBloco + l * passo + passo / 2
    if (d.total === 0) vazios += `M${n(x - 0.7)} ${n(y + 0.7)}l1.2 -1.6l.5 .4l-1.2 1.6z`
    else grupos[c] += `<use href="#dia${forca(d.total)}${Math.floor(f.sorte() * variantes)}" x="${n(x)}" y="${n(y)}"/>`
    if (i === r.ano.length - 1) f.add(`<g transform="translate(${n(x)} ${n(y)})"><circle class="hj" r="${n(passo * 0.62)}" fill="none" stroke="${COR.claro}" stroke-width="1"/></g>`)
    const mes = d.data.slice(5, 7)
    if (mes !== mesAntes) {
      mesAntes = mes
      f.texto(MESES[+mes - 1], { x: x - passo / 2, y: y0 + b * altBloco - 8, tam: W ? 13.5 : 14, cor: COR.apagado, inicio: 0.8, ciclo: 1e4 })
    }
  })
  if (W) [1, 3, 5].forEach((l) => f.texto(DIAS[l], { x: x0 - 8, y: y0 + l * passo + passo * 0.8, tam: 13, ancora: 'fim', cor: COR.apagado, inicio: 0.8, ciclo: 1e4 }))
  f.add(`<path d="${vazios}" fill="${COR.apagado}" opacity=".5"/>`)
  f.add(`<g fill="${COR.osso}">${grupos.map((g, c) => (g ? `<g class="mc" style="--e:${n(0.5 + c * 0.032)}s">${g}</g>` : '')).join('')}</g>`)

  const yl = W ? 254 : y0 + 2 * altBloco + 2
  f.texto(frase, { x: W ? x0 : 34, y: yl, tam: W ? 16.5 : 17.5, limite: W ? 560 : 352, altura: 1.42, inicio: 1.6 })
  if (W) {
    const xm = 802 - medir('mais', 'texto', 13.5)
    f.texto('mais', { x: xm, y: yl, tam: 13.5, cor: COR.apagado, inicio: 1.6, ciclo: 1e4 })
    ;[0, 1, 2, 3].forEach((k) => f.add(`<use href="#dia${k}0" x="${n(xm - 60 + k * 15)}" y="${yl - 4.5}" fill="${COR.osso}"/>`))
    f.texto('menos', { x: xm - 70, y: yl, tam: 13.5, ancora: 'fim', cor: COR.apagado, inicio: 1.6, ciclo: 1e4 })
  }
  return f
}

// ---------- sequência e semana ----------

export function ritmo(M, r, C) {
  const partes = noRitmo(C.mostrar), W = M.larga, bloco = { sequencia, semana }
  const resumo = { sequencia: () => fraseSequencia(r), semana: () => fraseSemana(r) }
  const f = M.nova('ritmo', partes.map((id) => `${C[id].titulo}. ${resumo[id]()}`).join(' '))
  f.lascas(W ? 8 : 10, 0.35)
  partes.forEach((id, i) => {
    const largura = W ? 352 : 352
    const x = !W ? 34 : partes.length === 1 ? (846 - largura) / 2 : i === 0 ? 44 : 846 - 44 - largura
    bloco[id](f, C[id], r, x, W ? 0 : i * 330, largura)
  })
  return f
}

const tituloMeio = (f, texto, x, y, largura, inicio) => f.titulo(texto.toUpperCase(), { x: x + largura / 2, y: y + 62, tam: 21, folga: 4, inicio, ciclo: 14, max: largura })

const fraseSequencia = ({ atual, recorde }) => {
  if (!recorde.dias) return 'A primeira começa na próxima contribuição.'
  if (atual.dias === recorde.dias) return `É o meu recorde, desde ${data(recorde.de)}.`
  return `Meu recorde é de ${recorde.dias} ${plural(recorde.dias, 'dia', 'dias')}, de ${data(recorde.de)} a ${data(recorde.ate)}.`
}

// Um golpe para cada dia do recorde. Os dias da sequência atual ficam dourados.
function sequencia(f, C, r, x, y, largura) {
  const { atual, recorde } = r, base = y + 236, alt = 84
  tituloMeio(f, C.titulo, x, y, largura, 0.3)
  const w = contador(f, atual.dias, { x, y: y + 134, tam: 58, fonte: 'titulo', inicio: 0.6 })
  f.texto(plural(atual.dias, 'dia seguido', 'dias seguidos'), { x: x + w + 6, y: y + 134, tam: 18, inicio: 1 })
  f.estilo('corte', `@keyframes corta{0%{transform:scale(0)}3%,100%{transform:scale(1)}}
.co{animation:corta 24s cubic-bezier(.1,.9,.2,1) var(--e) infinite backwards}
@keyframes fulgor{0%,100%{opacity:.55}50%{opacity:1}}
.fu{animation:fulgor 2.8s ease-in-out infinite}`)
  f.add(`<path d="${risco(largura, 1, f.sorte)}" transform="translate(${n(x)} ${n(base + 0.5)})" fill="${COR.apagado}" opacity=".6"/>`)
  const vagas = Math.max(recorde.dias, 7), passo = (largura - alt * INC * 0.62) / vagas, e = Math.min(7, passo * 0.62)
  let apagados = '', dourados = ''
  for (let i = 0; i < vagas; i++) {
    const h = alt * (0.56 + f.sorte() * 0.06), ouro = i < atual.dias
    const g = `<g transform="translate(${n(x + 3 + i * passo)} ${n(base)})"><path class="co" style="--e:${n(0.8 + i * 0.045)}s" d="${golpe(ouro ? h * 1.12 : h, ouro ? e * 1.3 : e)}"/></g>`
    if (ouro) dourados += g
    else apagados += g
  }
  f.add(`<g fill="${COR.osso}" opacity="${recorde.dias ? 0.42 : 0.18}">${apagados}</g>`)
  if (dourados) {
    f.defs.push(`<radialGradient id="brasao"><stop offset="0" stop-color="${COR.ouro}" stop-opacity=".6"/><stop offset="1" stop-color="${COR.ouro}" stop-opacity="0"/></radialGradient>`)
    const fim = x + 3 + (atual.dias - 1) * passo
    f.add(`<ellipse class="fu" cx="${n(fim + 10)}" cy="${n(base - 28)}" rx="34" ry="46" fill="url(#brasao)"/><g fill="${COR.ouro}">${dourados}</g>`)
  }
  f.texto(fraseSequencia(r), { x, y: base + 30, tam: 16, limite: largura, altura: 1.4, cor: COR.osso, inicio: 1.8 })
}

const COMO_LER = 'Quanto mais alto o golpe, mais contribuições.'
const maisForte = (d) => {
  const maior = Math.max(...d)
  return maior ? ` ${DIAS_LONGOS[d.indexOf(maior)]} lidera.` : ''
}
const fraseSemana = ({ porDiaDaSemana: d, totalAno }) =>
  `Contribuições no GitHub por dia da semana, em 12 meses: ${d.map((v, i) => `${DIAS_LONGOS[i].toLowerCase()} ${numero(v)}`).join(', ')}. Total de ${numero(totalAno)}.${maisForte(d)} ${COMO_LER}`

// Sete golpes, com a altura proporcional às contribuições de cada dia da semana.
function semana(f, C, r, x, y, largura) {
  const d = r.porDiaDaSemana, maior = Math.max(...d, 1), base = y + 236, alt = 104, passo = (largura - 26) / 7
  tituloMeio(f, C.titulo, x, y, largura, 0.7)
  // Digo logo embaixo do título o que os números contam, para ninguém precisar adivinhar.
  f.texto('Contribuições no GitHub por dia da semana, em 12 meses', { x: x + largura / 2, y: y + 88, tam: 14, ancora: 'meio', inicio: 1, ciclo: 1e4 })
  f.estilo('golpe', `@keyframes golpeia{0%{transform:scale(0)}2.2%{transform:scale(1.08)}3.2%,100%{transform:scale(1)}}
.go{animation:golpeia 24s cubic-bezier(.1,.9,.2,1) var(--e) infinite backwards}
@keyframes lampejo{0%{opacity:0;transform:scale(.6)}1%{opacity:1}3%,100%{opacity:0;transform:scale(1.12)}}
.la{opacity:0;animation:lampejo 24s ease-out var(--e) infinite}`)
  f.add(`<path d="${risco(largura, 1, f.sorte)}" transform="translate(${n(x)} ${n(base + 0.5)})" fill="${COR.apagado}" opacity=".6"/>`)
  d.forEach((v, i) => {
    const h = (v / maior) * alt, px = x + 4 + i * passo, forte = v === maior, e = 1.2 + i * 0.16, corpo = 5 + 9 * (v / maior)
    if (v) f.add(`<g transform="translate(${n(px)} ${n(base)})"><path class="go" style="--e:${n(e)}s" fill="${forte ? COR.claro : COR.osso}"${forte ? '' : ' opacity=".62"'} d="${golpe(h, corpo)}${rastro(h, corpo)}"/><path class="la" style="--e:${n(e)}s" fill="none" stroke="#fff" stroke-width="1.4" d="M-8 22L${n((h + 26) * INC)} ${n(-h - 26)}"/></g>`)
    f.texto(numero(v), { x: px + h * INC + 3, y: base - h - 7, tam: 14.5, ancora: 'meio', fonte: forte ? 'forte' : 'texto', cor: forte ? COR.claro : COR.apagado, inicio: e + 0.2, ciclo: 1e4 })
    f.texto(DIAS[i], { x: px + 7, y: base + 20, tam: 14.5, ancora: 'meio', cor: forte ? COR.claro : COR.apagado, inicio: 0.9, ciclo: 1e4 })
  })
  // O total sai da mesma soma do mapa do ano, então os dois sempre batem.
  const w = contador(f, numero(r.totalAno), { x, y: base + 50, tam: 21, fonte: 'forte', cor: COR.claro, inicio: 1.8 })
  f.texto(`${plural(r.totalAno, 'contribuição', 'contribuições')} no total.${maisForte(d)}`, { x: x + w + 7, y: base + 50, tam: 16, inicio: 2.2 })
  // E explico o desenho: cada golpe é uma barra do gráfico.
  f.texto(COMO_LER, { x, y: base + 73, tam: 16, inicio: 2.6 })
}

// ---------- última adaptação ----------

export function ultima(M, r, C) {
  const P = r.projetos.find((p) => !(C.ultima.esconder ?? []).includes(p.nome)), W = M.larga
  const quando = P && `${P.ha === 0 ? 'Hoje' : P.ha === 1 ? 'Ontem' : `Há ${P.ha} dias`}, em ${data(P.data)}${P.linguagem ? `, com ${P.linguagem}` : ''}.`
  const f = M.nova('ultima', P ? `${C.ultima.titulo}: ${P.nome}. ${quando}` : C.ultima.titulo)
  tituloCheio(f, M, C.ultima.titulo, W ? 1 : 0.86)
  f.lascas(5, 0.35)
  if (!P) { f.texto('Nenhum projeto público por enquanto.', { x: M.L / 2, y: 120, tam: 17, ancora: 'meio' }); return f }
  const nome = P.nome.replaceAll('-', ' '), y = W ? 122 : 116
  let tam = W ? 27 : 22
  while (medir(nome, 'titulo', tam) > (W ? 700 : 330)) tam -= 0.5
  const w = f.titulo(nome, { x: M.L / 2 - tam * 0.4, y, tam, inicio: 0.8, ciclo: 15 })
  f.estilo('elo', `@keyframes traca{0%{transform:scaleX(0)}9%,88%{transform:scaleX(1);opacity:1}94%{transform:scaleX(1);opacity:0}94.1%,100%{transform:scaleX(0);opacity:0}}
.s{animation:traca 9s cubic-bezier(.3,.1,.2,1) var(--e) infinite backwards}`)
  const t = tam * 0.5, xi = M.L / 2 - tam * 0.4 - w / 2
  f.add(`<g transform="translate(${n(xi)} ${n(y + tam * 0.4)})"><path class="s" style="--e:1.7s" fill="${COR.osso}" d="${risco(w, 2.7, f.sorte)}"/></g>
<path fill="none" stroke="${COR.osso}" stroke-width="${n(t * 0.11)}" d="M${n(xi + w + t)} ${y}l${n(t)} ${n(-t)}M${n(xi + w + t * 1.3)} ${n(y - t)}h${n(t * 0.7)}v${n(t * 0.7)}"/>`)
  f.texto(quando, { x: M.L / 2, y: y + (W ? 42 : 44), tam: W ? 17 : 17.5, limite: W ? 700 : 340, ancora: 'meio', altura: 1.4, inicio: 1.5 })
  return f
}
