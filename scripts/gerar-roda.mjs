// Gera o painel da roda (roda.svg e roda-celular.svg) com as contribuições reais do perfil.
// Uso: GITHUB_TOKEN=... node scripts/gerar-roda.mjs <pasta de saída>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const USUARIO = 'Daniel-Void'
const SAIDA = process.argv[2] ?? 'dist'
const FORMAS = JSON.parse(readFileSync(new URL('./roda-formas.json', import.meta.url)))

const COR = { fundo: '#000', osso: '#E8E4D8', apagado: '#8C887E', linha: '#3A3833', ouro: '#D4A84B', brilho: '#F6DE9C' }
const FONTE = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif"
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// ---------- dados ----------

async function consultar(query, variables) {
  const resposta = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': USUARIO },
    body: JSON.stringify({ query, variables }),
  })
  const corpo = await resposta.json()
  if (!resposta.ok || corpo.errors) throw new Error(JSON.stringify(corpo.errors ?? corpo))
  return corpo.data.user
}

// A API devolve no máximo um ano por consulta, então busca ano a ano desde a criação da conta.
async function buscarDias() {
  const { createdAt } = await consultar('query($u:String!){user(login:$u){createdAt}}', { u: USUARIO })
  const agora = new Date()
  const dias = new Map()
  for (let ano = new Date(createdAt).getUTCFullYear(); ano <= agora.getUTCFullYear(); ano++) {
    const fim = new Date(Date.UTC(ano, 11, 31, 23, 59, 59))
    const usuario = await consultar(
      `query($u:String!,$de:DateTime!,$ate:DateTime!){user(login:$u){contributionsCollection(from:$de,to:$ate){
        contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`,
      { u: USUARIO, de: `${ano}-01-01T00:00:00Z`, ate: (fim < agora ? fim : agora).toISOString() },
    )
    for (const semana of usuario.contributionsCollection.contributionCalendar.weeks)
      for (const dia of semana.contributionDays) dias.set(dia.date, dia.contributionCount)
  }
  return [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([data, total]) => ({ data, total }))
}

function resumir(dias) {
  const ativos = dias.filter((d) => d.total > 0).length
  const nivel = ativos === 0 ? 0 : ((ativos - 1) % 8) + 1
  const ano = dias.slice(-364)
  const semanas = []
  for (let i = 0; i < ano.length; i += 7) {
    const bloco = ano.slice(i, i + 7)
    semanas.push({ inicio: bloco[0].data, total: bloco.reduce((s, d) => s + d.total, 0) })
  }
  return { ativos, nivel, voltas: Math.floor(ativos / 8), semanas, totalAno: ano.reduce((s, d) => s + d.total, 0) }
}

// ---------- desenho ----------

const n = (v) => Number(v.toFixed(2))
const plural = (v, um, varios) => `${v.toLocaleString('pt-BR')} ${v === 1 ? um : varios}`

function texto(x, y, conteudo, { tam = 14, cor = COR.osso, ancora = 'start' } = {}) {
  return `<text x="${n(x)}" y="${n(y)}" font-family="${FONTE}" font-size="${tam}" fill="${cor}" text-anchor="${ancora}">${conteudo}</text>`
}

function algarismos(x, y, valor, tam) {
  let avanco = 0
  const partes = [...valor].map((c) => {
    const [largura, forma] = FORMAS.algarismos[c]
    const parte = `<path transform="translate(${avanco} 0)" d="${forma}"/>`
    avanco += largura
    return parte
  })
  return { svg: `<g fill="${COR.osso}" transform="translate(${x} ${y}) scale(${tam / 100})">${partes.join('')}</g>`, largura: (avanco * tam) / 100 }
}

// Giro em catraca: a cada 5 s recua 8°, passa 3° do ponto e assenta em 850 ms. Com 8/8, dá a volta inteira em 1,5 s.
function animacao(nivel) {
  const inicio = nivel * 45
  if (nivel === 8) {
    return `@keyframes giro{0%,62.5%{transform:rotate(0deg);animation-timing-function:cubic-bezier(.22,.9,.2,1)}81.25%,100%{transform:rotate(360deg)}}
.roda{animation:giro 8s infinite}`
  }
  const passo = 5000, ciclo = passo * 8, p = (ms) => `${n((ms / ciclo) * 100)}%`
  let quadros = ''
  for (let i = 0; i < 8; i++) {
    const t = i * passo + 900, a = inicio + i * 45
    quadros +=
      `${i === 0 ? '0%,' : ''}${p(t)}{transform:rotate(${a}deg);animation-timing-function:ease-out}` +
      `${p(t + 136)}{transform:rotate(${a - 8}deg);animation-timing-function:cubic-bezier(.4,0,.2,1)}` +
      `${p(t + 595)}{transform:rotate(${a + 48}deg);animation-timing-function:cubic-bezier(.3,0,.2,1)}` +
      `${p(t + 850)}{transform:rotate(${a + 45}deg)}`
  }
  quadros += `100%{transform:rotate(${inicio + 360}deg)}`
  return `@keyframes giro{${quadros}}
.roda{animation:giro ${ciclo / 1000}s infinite}`
}

// Os cabos conquistados ficam dourados; os que faltam ficam na cor de osso original.
function roda(cx, cy, tamanho, nivel) {
  const ponto = (graus) => {
    const r = ((graus - 90) * Math.PI) / 180
    return `${n(128 + 200 * Math.cos(r))} ${n(128 + 200 * Math.sin(r))}`
  }
  const de = -22.5 - nivel * 45 + 45, ate = 22.5
  const recorte =
    nivel === 0 ? '' : nivel === 8 ? 'M-80-80H336V336H-80Z' : `M128 128L${ponto(de)}A200 200 0 ${nivel > 4 ? 1 : 0} 1 ${ponto(ate)}Z`
  return `<g transform="translate(${cx - tamanho / 2} ${cy - tamanho / 2}) scale(${n(tamanho / 256)})"><g class="roda">
<use href="#base" fill="#B9B4A6"/><use href="#luz" fill="${COR.osso}"/>
<g clip-path="url(#ganhos)"><use href="#base" fill="${COR.ouro}"/><use href="#luz" fill="${COR.brilho}"/></g></g></g>
<clipPath id="ganhos"><path d="${recorte}"/>${nivel > 0 ? '<circle cx="128" cy="128" r="19"/>' : ''}</clipPath>`
}

// Um traço de nanquim por semana, inclinado como os riscos do banner.
function tracos(x, y, largura, altura, semanas, tam) {
  const maior = Math.max(...semanas.map((s) => s.total), 1)
  const passo = largura / semanas.length, inclinacao = 0.35
  let svg = `<path d="M${x} ${y + 0.5}H${x + largura}" stroke="${COR.linha}"/>`
  let ultimoMes = '', ultimoX = -99
  const pico = semanas.findIndex((s) => s.total === maior)
  semanas.forEach((s, i) => {
    const bx = x + i * passo + 1
    const h = s.total === 0 ? 0 : Math.max(4, (s.total / maior) * altura)
    if (h > 0) svg += `<path fill="${COR.osso}" d="M${n(bx)} ${y}L${n(bx + h * inclinacao)} ${n(y - h)}L${n(bx + 3.4)} ${y}Z"/>`
    const mes = s.inicio.slice(5, 7)
    if (mes !== ultimoMes && bx - ultimoX > tam * 2.6 && bx < x + largura - tam * 1.6) {
      if (ultimoMes !== '') { svg += texto(bx, y + tam + 7, MESES[+mes - 1], { tam, cor: COR.apagado }); ultimoX = bx }
    }
    ultimoMes = mes
  })
  if (pico >= 0 && semanas[pico].total > 0) {
    const px = x + pico * passo + 1 + altura * inclinacao, direita = px > x + largura - 60
    svg += texto(px + (direita ? -8 : 6), y - altura + tam * 0.8, maior.toLocaleString('pt-BR'), { tam, ancora: direita ? 'end' : 'start' })
  }
  return svg
}

function painel(resumo, celular) {
  const [L, A] = celular ? [420, 590] : [846, 300]
  const tam = celular ? 17 : 13.5
  const x = celular ? 28 : 338, largura = celular ? 350 : 462
  const yNumero = celular ? 372 : 84
  const numero = algarismos(x, yNumero, `${resumo.nivel}/8`, celular ? 66 : 62)
  const xLegenda = x + numero.largura + 20
  const descricao = `Roda em ${resumo.nivel} de 8. ${plural(resumo.ativos, 'dia', 'dias')} com contribuição desde a criação da conta e ${plural(resumo.totalAno, 'contribuição', 'contribuições')} nos últimos 12 meses.`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${A}" width="${L}" height="${A}" role="img" aria-label="${descricao}">
<title>${descricao}</title>
<style>.roda{transform-origin:128px 128px}
${animacao(resumo.nivel)}
@media (prefers-reduced-motion:reduce){.roda{animation:none}}</style>
<defs><path id="base" fill-rule="evenodd" d="${FORMAS.base}"/><path id="luz" fill-rule="evenodd" d="${FORMAS.luz}"/></defs>
<rect width="${L}" height="${A}" fill="${COR.fundo}"/>
${celular ? roda(210, 158, 256, resumo.nivel) : roda(162, 150, 252, resumo.nivel)}
${numero.svg}
${texto(xLegenda, yNumero - tam * 1.65, `${plural(resumo.ativos, 'dia ativo', 'dias ativos')}`, { tam: tam + 1.5 })}
${texto(xLegenda, yNumero - 1, `${plural(resumo.voltas, 'volta completa', 'voltas completas')}`, { tam: tam + 1.5, cor: COR.apagado })}
${tracos(x, A - (celular ? 72 : 64), largura, celular ? 92 : 104, resumo.semanas, tam - 1.5)}
${texto(x, A - 18, 'Contribuições por semana nos últimos 12 meses', { tam: tam - 1.5, cor: COR.apagado })}
</svg>
`
}

// DADOS=arquivo.json permite testar o desenho sem chamar a API.
const dias = process.env.DADOS ? JSON.parse(readFileSync(process.env.DADOS)) : await buscarDias()
const resumo = resumir(dias)
mkdirSync(SAIDA, { recursive: true })
writeFileSync(`${SAIDA}/roda.svg`, painel(resumo, false))
writeFileSync(`${SAIDA}/roda-celular.svg`, painel(resumo, true))
console.log(`Roda em ${resumo.nivel}/8, ${resumo.ativos} dias ativos, ${resumo.totalAno} contribuições em 12 meses.`)
