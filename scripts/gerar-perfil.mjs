// Este é o arquivo principal. Ele lê conteudo.json e desenha o perfil em fatias que se encaixam.
//   node scripts/gerar-perfil.mjs               gera fatias/ e README.md
//   node scripts/gerar-perfil.mjs roda painel   gera na pasta painel/ só o que muda todo dia (é a Action que usa)
//   node scripts/gerar-perfil.mjs previa        gera tudo com números de exemplo e um previa.html para abrir no navegador
// Por que fatias? Uma imagem só não aceita vários links. Cortada, cada pedaço leva o seu.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { COR, Fatia, contador, escapar, forma, limpar, medir, n, pincelada, quebrar, risco, rodaPadrao, sorteio, tons } from './desenho.mjs'
import { dadosDoPerfil, resumir } from './contribuicoes.mjs'
import { ALTURAS, ALT, FUNDO_WIDGETS, linhasDeWidgets, mapa, ritmo, ultima } from './widgets.mjs'

// Erro que eu escrevi aparece só com o recado. Os outros mostram o caminho completo, para dar para investigar.
process.on('uncaughtException', (e) => { console.error(`\n${e.constructor === Error ? e.message : e.stack}\n`); process.exit(1) })

const raiz = new URL('../', import.meta.url)
const C = lerConteudo()
// Na Action, o próprio GitHub diz o nome do repositório. No seu computador, vale o repositório de perfil: usuario/usuario.
const REPO = process.env.GITHUB_REPOSITORY ?? `${C.usuario}/${C.usuario}`
const RODA_URL = `https://raw.githubusercontent.com/${REPO}/painel/`
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// São duas montagens com as mesmas fatias: larga para computador, estreita para celular.
// Estas são as alturas com arte. Se o seu texto precisar de mais espaço, a fatia cresce sozinha.
const MONTAGENS = {
  larga: { L: 846, alturas: { banner: 282, links: 74, bio: 520, roda: 440, projetos: 350, projeto: 118, ferramentas: 380, final: 520 } },
  estreita: { L: 420, alturas: { banner: 140, links: 62, bio: 1068, roda: 722, projetos: 440, projeto: 176, ferramentas: 800, final: 590 } },
}

// Respingos do fundo: [desenho, x, y dentro da fatia, escala, opacidade].
// Alguns atravessam a emenda de propósito: é isso que faz as fatias parecerem uma imagem só.
const FUNDO = {
  larga: {
    links: [['d', 600, -30, 1.2, 0.2], ['c', -30, -20, 1.1, 0.22]],
    bio: [['b', 640, -60, 1.5, 0.16], ['c', 690, 330, 1.5, 0.3], ['e', 430, 440, 1.4, 0.2]],
    roda: [['d', -20, -50, 1.5, 0.22], ['a', 560, 330, 1.2, 0.2]],
    projetos: [['a', -40, 10, 1.7, 0.5], ['b', 380, -30, 1.6, 0.3], ['e', 330, 250, 1.3, 0.35]],
    projeto1: [['c', 640, 0, 1.4, 0.16]],
    projeto2: [['d', 560, 40, 1.6, 0.14]],
    projeto3: [['a', 520, 10, 1.4, 0.16]],
    ferramentas: [['b', -60, 20, 1.6, 0.26], ['c', 620, 10, 1.6, 0.26]],
    final: [['a', -60, 180, 1.9, 0.42], ['b', 540, 30, 1.7, 0.4], ['c', 620, 330, 1.5, 0.45], ['d', 40, 20, 1.6, 0.26]],
  },
  estreita: {
    links: [['c', -20, -30, 0.9, 0.25]],
    bio: [['b', 230, 560, 1.3, 0.14], ['a', -60, 820, 1.4, 0.14]],
    roda: [['d', -20, -20, 1.2, 0.24], ['c', 270, 560, 1.3, 0.24]],
    projetos: [['a', -60, 60, 1.6, 0.45], ['b', 200, -10, 1.4, 0.35]],
    projeto1: [['d', 220, 40, 1.3, 0.14]],
    projeto2: [['c', 260, 20, 1.3, 0.14]],
    projeto3: [['a', 160, 30, 1.2, 0.14]],
    ferramentas: [['b', 180, -20, 1.4, 0.26], ['a', -40, 380, 1.4, 0.2]],
    final: [['a', -80, 170, 1.6, 0.4], ['b', 190, 40, 1.5, 0.36], ['c', 250, 330, 1.3, 0.42]],
  },
}

// ---------- leitura ----------

// Confere o conteudo.json antes de desenhar, para o erro dizer o que arrumar.
function lerConteudo() {
  let c
  try { c = JSON.parse(readFileSync(new URL('conteudo.json', raiz))) }
  catch (e) { throw new Error(`O conteudo.json está com erro de escrita, quase sempre uma vírgula ou aspas: ${e.message}`) }
  const erro = (m) => { throw new Error(`conteudo.json: ${m}`) }
  if (!c.usuario) erro('falta "usuario", o seu nome de usuário no GitHub.')
  if (c.links.length > 2) erro('"links" aceita até 2, porque eles dividem a mesma linha.')
  if (c.final.length !== 3) erro('"final" precisa de 3 frases.')
  const icones = forma('icones')
  for (const [id] of c.ferramentas.icones)
    if (!icones[id]) erro(`não tenho o ícone "${id}". Tenho: ${Object.keys(icones).join(', ')}. Para baixar outro: node scripts/adicionar-icone.mjs ${id}`)
  // Limpa os textos, mas deixa os endereços e os nomes de arquivo como você escreveu.
  const fixos = ['usuario', 'url', 'artes', 'mostrar', 'esconder']
  const passar = (v) => typeof v === 'string' ? limpar(v) : Array.isArray(v) ? v.map(passar)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fixos.includes(k) ? x : passar(x)])) : v
  return passar(c)
}

// Cada lugar do perfil aceita uma arte. Sem arte, a fatia usa uma versão só com texto.
const guardadas = {}
function arte(lugar) {
  const nome = C.artes?.[lugar]
  if (!nome) return null
  return (guardadas[nome] ??= JSON.parse(readFileSync(new URL(`artes/${nome}.json`, raiz))))
}

// ---------- montagem ----------

// Cada fatia precisa saber a altura das outras para se posicionar na página.
// Por isso desenho duas vezes: um rascunho para medir os textos e depois a versão final.
function preparar(nome) {
  const rascunho = montar(nome, {}), alturas = {}
  const medidas = [['bio', bio, 'bio', 34], ['ferramentas', ferramentas, 'ferramentas', 30], ['final', final, 'final', 30],
    ...C.projetos.itens.map((_, i) => [`projeto${i + 1}`, (M) => projeto(M, i), null, 16])]
  for (const [id, desenhar, lugar, margem] of medidas) {
    const f = desenhar(rascunho), precisa = Math.ceil(f.fim + margem)
    alturas[id] = lugar && !arte(lugar) ? precisa : f.fim + 4 <= f.h ? f.h : precisa
  }
  const legenda = fimDaLegenda(nome), padrao = rascunho.a.roda
  alturas.roda = legenda + 4 <= padrao ? padrao : Math.ceil(legenda + 28)
  if (!arte('projetos')) alturas.projetos = nome === 'larga' ? 150 : 120
  return montar(nome, alturas)
}

function montar(nome, medidas) {
  const { L, alturas } = MONTAGENS[nome], a = { ...alturas, ...medidas }
  const linhas = [['banner', a.banner], ...(C.links.length ? [['links', a.links]] : []), ['bio', a.bio], ['roda', a.roda],
    ...linhasDeWidgets(C.widgets.mostrar).map((id) => [id, ALTURAS[nome](id, C.widgets.mostrar)]), ['projetos', a.projetos],
    ...C.projetos.itens.map((_, i) => [`projeto${i + 1}`, a[`projeto${i + 1}`] ?? a.projeto]), ['ferramentas', a.ferramentas], ['final', a.final]]
  const y = {}, h = {}
  let soma = 0
  for (const [id, alt] of linhas) { y[id] = soma; h[id] = alt; soma += alt }
  const fundo = linhas.flatMap(([id]) => (FUNDO[nome][id] ?? FUNDO_WIDGETS[nome][id] ?? []).map(([g, x, dy, ...r]) => [g, x, y[id] + dy, ...r]))
  const nova = (id, rotulo, x = 0, w = L) => {
    const f = new Fatia({ w, h: h[id], x, y: y[id], total: soma, L, rotulo })
    if (id !== 'banner') f.fundo(fundo)
    return f
  }
  return { nome, L, larga: nome === 'larga', nova, a }
}

// ---------- fatias ----------

function banner(M) {
  const B = arte('banner')
  if (!B) return bannerDeTexto(M)
  if (!B.letras) return bannerDeImagem(M, B)
  // Este é o meu: textura, figura, roda e letras em camadas separadas, para cada uma se mexer do seu jeito.
  const e = M.L / 846, f = M.nova('banner', C.nome)
  f.defs.push(`<linearGradient id="some" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000"/></linearGradient>`)
  f.estilo('banner', `@keyframes vem{from{opacity:0}}
@keyframes deriva{from{transform:translate(0,0)}to{transform:translate(-9px,7px)}}
.tx{animation:vem 1.6s ease-out backwards,deriva 11s ease-in-out infinite alternate}
@keyframes risca{from{opacity:0;transform:translate(9px,-7px)}}
@keyframes brasa{0%,12%,100%{opacity:1}6%{opacity:.6}}
.lt{animation:risca .5s cubic-bezier(.2,.8,.2,1) var(--e) backwards,brasa 12s ease-in-out calc(var(--e)*2.2 + 5s) infinite}
@keyframes catraca{${quadrosCatraca(0)}}
.rd{transform-origin:${B.centro[0]}px ${B.centro[1]}px;animation:vem 1s ease-out .2s backwards,catraca 40s 1.4s infinite}
@keyframes respira{0%,100%{opacity:.72}50%{opacity:1}}
.fg{animation:vem 1.4s ease-out 1.5s backwards,respira 6s ease-in-out 3s infinite}`)
  const camada = ([meio, claro]) => `<path fill-rule="evenodd" fill="#77746b" d="${meio}"/><path fill-rule="evenodd" fill="${COR.claro}" d="${claro}"/>`
  f.add(`<g transform="scale(${n(e * 1000) / 1000})"><g class="tx">${camada(B.textura)}</g>
<g class="fg">${camada(B.figura)}</g><g class="rd">${camada(B.roda)}</g>
${B.letras.map((l, i) => `<g class="lt" style="--e:${n(0.5 + i * 0.12)}s">${camada(l.p)}</g>`).join('')}</g>`)
  f.lascas(M.larga ? 14 : 8, 0.8)
  f.add(`<rect x="0" y="${n(f.h * 0.86)}" width="${f.w}" height="${n(f.h * 0.14 + 2)}" fill="url(#some)"/>`)
  return f
}

// Sem arte: seu nome em letras grandes, a roda girando em cima e respingos atrás.
function bannerDeTexto(M) {
  const f = M.nova('banner', C.nome), W = M.larga, e = M.L / 846, R = arte('roda') ?? rodaPadrao()
  f.fundo([['b', 520, -20, 1.9, 0.4], ['d', -30, -20, 1.8, 0.35], ['a', 40, 130, 1.5, 0.3], ['c', 640, 90, 1.5, 0.35]].map(([g, x, y, s, op]) => [g, x * e, y * e, s * e, op]))
  f.estilo('rodinha', `@keyframes catraca{${quadrosCatraca(0)}}
.rd{animation:catraca 40s 1.4s infinite}`)
  f.add(`<g transform="translate(${n(M.L / 2)} ${W ? 88 : 46}) scale(${W ? 0.46 : 0.25})"><g class="rd"><g transform="translate(-128 -128)"><path fill-rule="evenodd" fill="#77746b" d="${R.base}"/><path fill-rule="evenodd" fill="${COR.claro}" d="${R.luz}"/></g></g></g>`)
  f.titulo(C.nome.toUpperCase(), { x: M.L / 2, y: W ? 220 : 114, tam: W ? 66 : 33, folga: W ? 16 : 7, inicio: 0.4, max: M.L - (W ? 110 : 56) })
  f.lascas(W ? 14 : 8, 0.8)
  return f
}

// Arte deitada, na proporção 3 por 1, já com o seu nome desenhado nela.
function bannerDeImagem(M, B) {
  const f = M.nova('banner', C.nome)
  f.estilo('chegada', `@keyframes vem{from{opacity:0}}
.tx{animation:vem 1.6s ease-out backwards}`)
  f.add(`<g class="tx" transform="scale(${n((M.L / B.w) * 1000) / 1000})">${tons(B.p)}</g>`)
  f.lascas(M.larga ? 14 : 8, 0.8)
  return f
}

function sublinhado(f, x, y, w, inicio, esp = 1.6) {
  f.estilo('sub', `@keyframes traca{0%{transform:scaleX(0)}9%,88%{transform:scaleX(1);opacity:1}94%{transform:scaleX(1);opacity:0}94.1%,100%{transform:scaleX(0);opacity:0}}
.s{animation:traca 9s cubic-bezier(.3,.1,.2,1) var(--e) infinite backwards}`)
  f.add(`<g transform="translate(${n(x)} ${n(y)})"><path class="s" style="--e:${n(inicio)}s" fill="${COR.osso}" d="${risco(w, esp * 1.6, f.sorte)}"/></g>`)
}

// Seta de link: um risco na diagonal que dá um passo de tempos em tempos.
function seta(f, x, y, t) {
  f.estilo('seta', `@keyframes passo{0%,82%,100%{transform:translate(0,0)}90%{transform:translate(4px,-4px)}}
.st{animation:passo 4.5s ease-in-out infinite}`)
  f.add(`<g transform="translate(${n(x)} ${n(y)})"><path class="st" fill="none" stroke="${COR.osso}" stroke-width="${n(t * 0.11)}" stroke-linecap="square" d="M0 0L${t} ${-t}M${n(t * 0.3)} ${-t}H${t}V${n(-t * 0.3)}"/></g>`)
}

function botao(M, i) {
  const meia = M.L / C.links.length, link = C.links[i], f = M.nova('links', link.texto, i * meia, meia)
  const tam = M.larga ? 23 : 16.5, folga = tam * 0.22, x = meia / 2 - tam * 0.5, y = f.h / 2 + tam * 0.3
  const w = f.titulo(link.texto.toUpperCase(), { x, y, tam, folga, inicio: 0.9 + i * 0.35, ciclo: 12, max: meia - tam * 3 })
  sublinhado(f, x - w / 2, y + tam * 0.5, w, 1.8 + i * 0.4)
  seta(f, x + w / 2 + tam * 0.6, y, tam * 0.5)
  f.lascas(3)
  return f
}

// A arte da bio: a câmera se aproxima devagar, e as bordas somem no preto para a imagem não parecer colada.
function arteDaBio(f, E, x, y, w) {
  const e = w / E.w, h = E.h * e
  f.estilo('camera', `@keyframes camera{from{transform:scale(1)}to{transform:scale(1.05)}}
.cam{transform-origin:330px 330px;animation:camera 13s ease-in-out infinite alternate}
@keyframes cintila{0%,100%{transform:scale(.2) rotate(0deg);opacity:0}50%{transform:scale(1) rotate(45deg);opacity:1}}
.cn{animation:cintila var(--c) ease-in-out var(--e) infinite}
@keyframes abre{from{transform:translate(0,0)}}
.ab{transform:translate(1100px,-1500px);animation:abre 1.5s cubic-bezier(.6,0,.25,1) .35s backwards}
@keyframes pulsa{0%,100%{opacity:.12}50%{opacity:.6}}
.pu{animation:pulsa 5s ease-in-out var(--e) infinite}`)
  // Opcional, dentro do arquivo da arte: estrelas que piscam [x, y, tamanho, segundos] e névoas que pulsam [x, y, raio, atraso].
  const estrelas = E.estrelas ?? [], nucleos = E.nevoas ?? []
  f.defs.push(`<radialGradient id="nucleo"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${COR.claro}" stop-opacity=".5"/><stop offset="1" stop-color="${COR.claro}" stop-opacity="0"/></radialGradient>
<linearGradient id="dir"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="pe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="esq"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<clipPath id="qa"><rect width="${E.w - 2}" height="${E.h - 2}"/></clipPath>`)
  const r = sorteio(3), lado = []
  for (let i = 0; i <= 24; i++) lado.push(`L${n(-120 + r() * 70 - (i % 3 === 0 ? 60 : 0))} ${n(-80 + (i / 24) * (E.h + 1300))}`)
  f.add(`<g transform="translate(${n(x)} ${n(y)}) scale(${n(e * 1000) / 1000})" clip-path="url(#qa)"><g class="cam">${tons(E.p)}
${nucleos.map(([cx, cy, t, d]) => `<ellipse class="pu" style="--e:${d}s" cx="${cx}" cy="${cy}" rx="${t}" ry="${n(t * 0.55)}" fill="url(#nucleo)"/>`).join('')}
${estrelas.map(([cx, cy, t, c], i) => `<g transform="translate(${cx} ${cy})"><path class="cn" style="--c:${c}s;--e:-${n(i * 0.7)}s" fill="#fff" d="M0 ${-t}L${n(t * 0.09)} ${n(-t * 0.09)}L${t} 0L${n(t * 0.09)} ${n(t * 0.09)}L0 ${t}L${n(-t * 0.09)} ${n(t * 0.09)}L${-t} 0L${n(-t * 0.09)} ${n(-t * 0.09)}Z"/></g>`).join('')}</g>
<rect x="${E.w - 180}" width="164" height="${E.h}" fill="url(#dir)"/><rect width="${n(26 / e)}" height="${E.h}" fill="url(#esq)"/><rect y="${E.h - 160}" width="${E.w}" height="142" fill="url(#pe)"/>
<path class="ab" fill="#000" d="M1200 -80${lado.join('')}L1200 ${E.h + 1300}Z"/></g>
<path d="M${n(x + w - 13)} ${n(y)}h15v${n(h)}h-15ZM${n(x + 10)} ${n(y + h - 13)}h${n(w - 10)}v15h${n(10 - w)}Z"/>`)
  return h
}

function bio(M) {
  const B = C.bio, f = M.nova('bio', `${B.titulo}. ${B.paragrafos.join(' ')}`), E = arte('bio')
  let x, y, limite, tam, tt
  if (M.larga) { x = E ? 392 : 44; y = 74; limite = E ? 414 : 758; tam = 18.6; tt = 25 }
  else { x = 28; y = E ? 648 : 60; limite = 366; tam = 18.4; tt = 23.5 }
  if (E) arteDaBio(f, E, 0, 0, M.larga ? 520 * (736 / 1076) : 420)
  f.lascas(M.larga ? 9 : 7, 0.4)
  const linhas = quebrarTitulo(B.titulo, tt, limite)
  linhas.forEach((l, i) => f.titulo(l, { x, y: y + i * tt * 1.32, tam: tt, ancora: 'inicio', inicio: 0.6 + i * 0.35, ciclo: 16, pincel: i === 0, max: limite }))
  y += (linhas.length - 1) * tt * 1.32 + tam * 2.15
  B.paragrafos.forEach((p, i) => { y = f.texto(p, { x, y, tam, limite, altura: 1.46, inicio: 1.5 + i * 0.75 }) + tam * 0.62 })
  return f
}

function quebrarTitulo(t, tam, limite) {
  const linhas = [[]]
  for (const p of t.split(' ')) {
    if (linhas.at(-1).length && medir([...linhas.at(-1), p].join(' '), 'titulo', tam) > limite) linhas.push([])
    linhas.at(-1).push(p)
  }
  return linhas.map((l) => l.join(' '))
}

// Giro em catraca: a roda recua 8°, passa 3° do ponto e assenta. Leva 850 ms e se repete a cada 5 s.
function quadrosCatraca(inicio) {
  const passo = 5000, ciclo = passo * 8, p = (ms) => `${n((ms / ciclo) * 100)}%`
  let q = ''
  for (let i = 0; i < 8; i++) {
    const t = i * passo + 900, a = inicio + i * 45
    q += `${i === 0 ? '0%,' : ''}${p(t)}{transform:rotate(${a}deg);animation-timing-function:ease-out}` +
      `${p(t + 136)}{transform:rotate(${a - 8}deg);animation-timing-function:cubic-bezier(.4,0,.2,1)}` +
      `${p(t + 595)}{transform:rotate(${a + 48}deg);animation-timing-function:cubic-bezier(.3,0,.2,1)}` +
      `${p(t + 850)}{transform:rotate(${a + 45}deg)}`
  }
  return q + `100%{transform:rotate(${inicio + 360}deg)}`
}

// Os raios já conquistados ficam dourados: desenho a roda duas vezes e recorto a dourada no ângulo certo.
function rodaDourada(f, cx, cy, tam, nivel) {
  const R = arte('roda') ?? rodaPadrao(), ini = nivel * 45
  f.estilo('roda', `@keyframes giro{${nivel === 8
    ? '0%,62.5%{transform:rotate(0deg);animation-timing-function:cubic-bezier(.22,.9,.2,1)}81.25%,100%{transform:rotate(360deg)}'
    : quadrosCatraca(ini)}}
.roda{transform-origin:0 0;transform:rotate(${ini}deg);animation:giro ${nivel === 8 ? 8 : 40}s infinite}
@keyframes chega{from{opacity:0;transform:scale(.72) rotate(-60deg)}}
.chega{animation:chega 1.5s cubic-bezier(.2,.9,.2,1) .2s backwards}
@keyframes aura{0%,25%{opacity:.16;transform:scale(.8)}36%{opacity:.75;transform:scale(1.04)}100%{opacity:.16;transform:scale(.8)}}
.aura{animation:aura 5s ease-out infinite}
@keyframes faisca{0%,26%{opacity:0;transform:translateY(-128px) scaleY(.4)}34%{opacity:1}48%,100%{opacity:0;transform:translateY(-158px) scaleY(1.1)}}
.fa{opacity:0;animation:faisca 5s cubic-bezier(.1,.7,.3,1) infinite}`)
  const ponto = (g) => { const r = ((g - 90) * Math.PI) / 180; return `${n(200 * Math.cos(r))} ${n(200 * Math.sin(r))}` }
  const recorte = nivel === 0 ? '' : nivel === 8 ? 'M-210-210H210V210H-210Z' : `M0 0L${ponto(22.5 - nivel * 45)}A200 200 0 ${nivel > 4 ? 1 : 0} 1 ${ponto(22.5)}Z`
  f.defs.push(`<path id="base" fill-rule="evenodd" d="${R.base}"/><path id="luz" fill-rule="evenodd" d="${R.luz}"/>
<clipPath id="ganhos"><path d="${recorte}"/>${nivel > 0 ? '<circle r="19"/>' : ''}</clipPath>
<radialGradient id="halo"><stop offset="0" stop-color="${COR.ouro}" stop-opacity=".55"/><stop offset=".55" stop-color="${COR.ouro}" stop-opacity=".16"/><stop offset="1" stop-color="${COR.ouro}" stop-opacity="0"/></radialGradient>`)
  const par = (a, b) => `<g transform="translate(-128 -128)"><use href="#base" fill="${a}"/><use href="#luz" fill="${b}"/></g>`
  f.add(`<g transform="translate(${cx} ${cy}) scale(${n((tam / 256) * 100) / 100})"><circle class="aura" r="185" fill="url(#halo)"/>
${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<g transform="rotate(${i * 45})"><path class="fa" fill="${COR.brilho}" d="M-1.6 0L0 -22L1.6 0L0 7Z"/></g>`).join('')}
<g class="chega"><g class="roda">${par('#B9B4A6', COR.osso)}<g clip-path="url(#ganhos)">${par(COR.ouro, COR.brilho)}</g></g></g></g>`)
}

// Barras inclinadas, uma por semana, com o maior valor escrito em cima do pico.
function grafico(f, x, y, largura, altura, semanas, tam) {
  const maior = Math.max(...semanas.map((s) => s.total), 1), passo = largura / semanas.length, inc = 0.35
  f.estilo('traco', `@keyframes cresce{0%{transform:scaleY(0)}4%,100%{transform:scaleY(1)}}
.g{animation:cresce 22s cubic-bezier(.2,.8,.2,1) var(--e) infinite backwards}`)
  f.add(`<path d="${risco(largura, 1, f.sorte)}" transform="translate(${x} ${y + 0.5})" fill="${COR.apagado}" opacity=".6"/>`)
  let s = '', mesAnterior = '', ultimo = -99
  const pico = semanas.findIndex((v) => v.total === maior)
  semanas.forEach((v, i) => {
    const bx = i * passo + 1, h = v.total === 0 ? 0 : Math.max(4, (v.total / maior) * altura)
    if (h) s += `<path class="g" style="--e:${n(1 + i * 0.03)}s" d="M${n(bx)} 0L${n(bx + h * inc)} ${n(-h)}L${n(bx + 3.6)} 0Z"/>`
    const mes = v.inicio.slice(5, 7)
    if (mes !== mesAnterior && bx - ultimo > tam * 2.7 && bx < largura - tam * 1.7) {
      if (mesAnterior !== '') { f.texto(MESES[+mes - 1], { x: x + bx, y: y + tam * 1.55, tam, cor: COR.apagado, inicio: 1.2, ciclo: 1e4 }); ultimo = bx }
    }
    mesAnterior = mes
  })
  f.add(`<g transform="translate(${x} ${y})" fill="${COR.osso}">${s}</g>`)
  if (semanas[pico]?.total > 0) {
    const px = x + pico * passo + 1 + altura * inc, direita = px > x + largura - 60
    f.texto(maior.toLocaleString('pt-BR'), { x: px + (direita ? -8 : 6), y: y - altura + tam * 0.8, tam, ancora: direita ? 'fim' : 'inicio', inicio: 2.2, ciclo: 1e4 })
  }
}

// A legenda fica por último na fatia da roda, então é ela que decide se a fatia precisa crescer.
function fimDaLegenda(nome) {
  const W = nome === 'larga', tam = W ? 16.5 : 16
  return (W ? 412 : 646) + (quebrar(C.roda.legenda, 'texto', tam, W ? 780 : 360).length - 1) * tam * 1.4
}

function painelRoda(M, r) {
  const plural = (v, um, varios) => (v === 1 ? um : varios), T = C.roda, W = M.larga
  const f = M.nova('roda', `${T.titulo}. Roda em ${r.nivel} de 8, com ${r.ativos} ${plural(r.ativos, 'dia ativo', 'dias ativos')} e ${r.voltas} ${plural(r.voltas, 'volta completa', 'voltas completas')}. ${r.totalAno} contribuições nos últimos 12 meses. ${T.legenda}`)
  f.titulo(T.titulo.toUpperCase(), { x: M.L / 2, y: W ? 72 : 62, tam: W ? 34 : 27, folga: W ? 13 : 8, inicio: 0.3, max: M.L - 70 })
  f.lascas(W ? 7 : 7, 0.4)
  const cx = W ? 186 : 210, cy = W ? 250 : 224
  rodaDourada(f, cx, cy, W ? 250 : 240, r.nivel)
  const x = W ? 372 : 30, largura = W ? 422 : 352, y1 = W ? 172 : 430, tam = W ? 17 : 18
  const w = contador(f, `${r.nivel}/8`, { x, y: y1, tam: W ? 66 : 64, fonte: 'titulo', inicio: 0.6 })
  const xl = x + w + 24
  const w1 = contador(f, r.ativos, { x: xl, y: y1 - tam * 1.55, tam: tam + 2, fonte: 'forte', inicio: 1 })
  f.texto(plural(r.ativos, 'dia ativo', 'dias ativos'), { x: xl + w1 + 6, y: y1 - tam * 1.55, tam, inicio: 1.2 })
  const w2 = contador(f, r.voltas, { x: xl, y: y1, tam: tam + 2, fonte: 'forte', inicio: 1.2 })
  f.texto(plural(r.voltas, 'volta completa', 'voltas completas'), { x: xl + w2 + 6, y: y1, tam, cor: COR.apagado, inicio: 1.4 })
  const yg = W ? 318 : 566
  grafico(f, x, yg, largura, W ? 104 : 96, r.semanas, W ? 13.5 : 14)
  f.texto('Contribuições por semana nos últimos 12 meses', { x, y: yg + (W ? 43 : 45), tam: W ? 14 : 14.5, cor: COR.apagado, inicio: 1.8 })
  f.texto(T.legenda, { x: M.L / 2, y: W ? 412 : 646, tam: W ? 16.5 : 16, limite: W ? 780 : 360, ancora: 'meio', altura: 1.4, inicio: 2 })
  return f
}

// Luz suave atrás das figuras, para o preto delas não sumir no fundo.
function aura(f, id, cx, cy, rx, ry, op) {
  f.defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${COR.claro}" stop-opacity="${op}"/><stop offset=".6" stop-color="${COR.claro}" stop-opacity="${n(op * 0.36)}"/><stop offset="1" stop-color="${COR.claro}" stop-opacity="0"/></radialGradient>`)
  f.estilo('aurab', `@keyframes aurab{0%,100%{opacity:.62}50%{opacity:1}}
.au{animation:aurab 5.5s ease-in-out infinite}`)
  f.add(`<ellipse class="au" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`)
}

function projetos(M) {
  const f = M.nova('projetos', C.projetos.titulo), A = arte('projetos'), W = M.larga
  if (!A) {
    f.lascas(W ? 10 : 7, 0.7)
    f.titulo(C.projetos.titulo.toUpperCase(), { x: W ? 44 : 28, y: W ? 98 : 78, tam: W ? 52 : 34, folga: W ? 10 : 8, ancora: 'inicio', inicio: 0.4, max: M.L - (W ? 88 : 56) })
    return f
  }
  const w = W ? 352 : 330, e = w / A.w, x = M.L - w + 2, y = f.h - A.h * e + (W ? 2 : 0)
  f.lascas(W ? 10 : 7, 0.7)
  aura(f, 'aa', n(x + w * 0.54), n(y + A.h * e * 0.5), w * 0.6, A.h * e * 0.5, 0.55)
  f.estilo('agachado', `@keyframes folego{0%,100%{transform:scale(1,1)}50%{transform:scale(1.006,1.014)}}
.fo{transform-origin:560px 889px;animation:folego 4.6s ease-in-out infinite}
@keyframes entra{from{opacity:0;transform:translate(70px,-46px)}}
.en{animation:entra .9s cubic-bezier(.2,.8,.2,1) .4s backwards}
@keyframes fio{0%,70%{transform:translate(190px,-150px);opacity:0}73%{opacity:1}84%{opacity:1}88%,100%{transform:translate(0,0);opacity:0}}
.fi{opacity:0;animation:fio 6s ease-in infinite}
@keyframes ponta{0%,86%,100%{transform:scale(0) rotate(0)}90%{transform:scale(1) rotate(40deg)}}
.po{transform:scale(0);animation:ponta 6s ease-out infinite}`)
  // Opcional, dentro do arquivo da arte: "fio" é um pedaço do desenho que relampeja, e "ponta" é onde a faísca aparece.
  const golpe = A.fio ? `
<path class="fi" fill="#fff" d="${A.fio}"/><g transform="translate(${A.ponta.join(' ')})"><path class="po" fill="#fff" d="M0 -46L4 -4L46 0L4 4L0 46L-4 4L-46 0L-4 -4Z"/></g>` : ''
  f.add(`<g transform="translate(${n(x)} ${n(y)}) scale(${n(e * 1000) / 1000})"><g class="en"><g class="fo"><path d="${A.sil}"/>${tons(A.p)}${golpe}</g></g></g>`)
  f.titulo(C.projetos.titulo.toUpperCase(), { x: W ? 44 : 28, y: W ? 196 : 84, tam: W ? 52 : 34, folga: W ? 10 : 8, ancora: 'inicio', inicio: 0.4, max: W ? 440 : 364 })
  return f
}

function projeto(M, i) {
  const P = C.projetos.itens[i], f = M.nova(`projeto${i + 1}`, `${P.nome}. ${P.texto}`), W = M.larga
  const x = W ? 44 : 28, larg = M.L - 2 * x, tam = W ? 27 : 24.5
  f.add(`<path transform="translate(${x} 1)" fill="${COR.osso}" opacity=".5" d="${risco(larg, 1.3, f.sorte)}"/>`)
  f.lascas(W ? 5 : 4, 0.35)
  const y = W ? 48 : 44
  const w = f.titulo(P.nome, { x, y, tam, folga: 0.6, ancora: 'inicio', inicio: 0.4 + i * 0.3, ciclo: 15, max: larg - tam * 1.2 })
  sublinhado(f, x, y + tam * 0.36, w, 1.4 + i * 0.4, 1.7)
  seta(f, x + w + tam * 0.5, y - 1, tam * 0.5)
  f.texto(P.texto, { x, y: y + (W ? 41 : 42), tam: W ? 17.6 : 18, limite: larg, altura: 1.42, inicio: 1 + i * 0.3 })
  return f
}

function ferramentas(M) {
  const F = C.ferramentas, W = M.larga, D = forma('icones')
  const f = M.nova('ferramentas', `${F.titulo}: ${F.icones.map(([, nome]) => nome).join(', ')}. ${F.texto}`)
  f.titulo(F.titulo.toUpperCase(), { x: M.L / 2, y: W ? 76 : 66, tam: W ? 34 : 26, folga: W ? 13 : 7, inicio: 0.3, max: M.L - 70 })
  f.lascas(6, 0.35)
  f.estilo('icone', `@keyframes brota{from{opacity:0;transform:translateY(12px) scale(.6)}}
@keyframes vaga{0%,9%,100%{transform:translateY(0);opacity:1}4.5%{transform:translateY(-5px);opacity:.55}}
.i{animation:brota .6s cubic-bezier(.2,.9,.2,1) var(--e) backwards,vaga 9s ease-in-out calc(var(--v) + 3s) infinite}`)
  const S = arte('ferramentas'), col = W ? 8 : 4, passo = W ? (S ? 72 : 103) : 90, lado = W ? 34 : 38, x0 = W ? 44 : 420 / 2 - (4 * 90) / 2 + 26, y0 = W ? 122 : 110, py = W ? 76 : 78
  const depois = y0 + Math.ceil(F.icones.length / col) * py
  F.icones.forEach(([id], i) => {
    const c = i % col, l = Math.floor(i / col)
    f.add(`<g transform="translate(${n(x0 + c * passo)} ${n(y0 + l * py)})"><g class="i" style="--e:${n(0.8 + i * 0.06)}s;--v:${n((c + l * 1.5) * 0.18)}s"><path fill="${COR.osso}" transform="scale(${n((lado / 24) * 100) / 100})" d="${D[id]}"/></g></g>`)
  })
  // No computador a figura fica ao lado dos ícones. No celular ela vem depois do texto, onde ele terminar.
  if (S && W) sprite(f, S, 660, 98, 1.72)
  const fim = f.texto(F.texto, W ? { x: 44, y: depois + 32, tam: 17.4, limite: S ? 600 : 758, altura: 1.44, inicio: 1.6 } : { x: 210, y: depois + 18, tam: 18, limite: 362, ancora: 'meio', altura: 1.42, inicio: 1.6 })
  if (S && !W) {
    const y = Math.max(590, fim)
    sprite(f, S, 128, y, 1.64)
    f.fim = y + 112 * 1.64 - 10
  }
  return f
}

// Pixel art quadro a quadro: todos os quadros estão no arquivo, e o CSS mostra um de cada vez.
function sprite(f, S, x, y, e) {
  const q = S.quadros.length, dur = 1.9
  f.estilo('sprite', `@keyframes quadro{0%{visibility:visible}${100 / q}%,100%{visibility:hidden}}
.q{visibility:hidden;animation:quadro ${dur}s step-end infinite}.q0{visibility:visible}`)
  aura(f, 'as', n(x + 50 * e), n(y + 62 * e), 66 * e, 62 * e, 0.42)
  f.add(`<g transform="translate(${n(x)} ${n(y)}) scale(${e})" shape-rendering="crispEdges">${S.quadros
    .map((c, i) => `<g class="q${i === 0 ? ' q0' : ''}" style="animation-delay:-${n(dur - (i * dur) / q)}s">${Object.entries(c).map(([k, d]) => `<path fill="${S.cores[k]}" d="${d}"/>`).join('')}</g>`).join('')}</g>`)
}

function final(M) {
  const f = M.nova('final', C.final.join(' ')), A = arte('final'), W = M.larga
  if (!A) return finalDeTexto(f, W, M.L)
  const e = W ? 0.475 : 0.44, w = A.w * e, x = M.L / 2 - w / 2, y = W ? 34 : 104, meio = M.L / 2, pe = y + A.h * e
  f.lascas(W ? 16 : 10, 0.8)
  aura(f, 'af', meio, n(y + A.h * e * 0.5), w * 0.82, A.h * e * 0.52, 0.5)
  f.estilo('flutua', `@keyframes flutua{0%,100%{transform:translateY(7px)}50%{transform:translateY(-9px)}}
.fl{animation:flutua 5.4s ease-in-out infinite}
@keyframes sombra{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.72);opacity:.5}}
.so{transform-origin:${meio}px 0;animation:sombra 5.4s ease-in-out infinite}
@keyframes sobe{from{opacity:0;transform:translateY(40px)}}
.sb{animation:sobe 1.3s cubic-bezier(.2,.8,.2,1) .3s backwards}`)
  f.add(`<ellipse class="so" cx="${meio}" cy="${n(pe + 14)}" rx="${n(w * 0.4)}" ry="9" fill="url(#af)"/>
<g class="sb"><g class="fl"><g transform="translate(${n(x)} ${n(y)}) scale(${e})"><path d="${A.sil}"/>${tons(A.p)}</g></g></g>`)
  const [a, b, c] = C.final
  if (W) {
    const t = 21, bloco = (txt, bx, anc, ini) => quebrarTitulo(txt, t, 190).forEach((l, i) => f.titulo(l, { x: bx, y: 190 + i * 31, tam: t, ancora: anc, inicio: ini + i * 0.3, ciclo: 17, pincel: i === 0, max: 220 }))
    bloco(a, 44, 'inicio', 0.8); bloco(b, M.L - 44, 'fim', 1.6)
    f.titulo(c, { x: meio, y: 478, tam: t, inicio: 2.6, ciclo: 17, max: 758 })
  } else {
    f.titulo(a, { x: meio, y: 42, tam: 18, inicio: 0.6, ciclo: 17, max: 364 })
    f.titulo(b, { x: meio, y: 72, tam: 18, inicio: 1.2, ciclo: 17, max: 364 })
    quebrarTitulo(c, 18, 340).forEach((l, i) => f.titulo(l, { x: meio, y: pe + 50 + i * 27, tam: 18, inicio: 2 + i * 0.4, ciclo: 17, pincel: i === 0 }))
  }
  return f
}

function finalDeTexto(f, W, L) {
  let y = W ? 74 : 62
  f.lascas(W ? 16 : 10, 0.8)
  C.final.forEach((frase, k) => quebrarTitulo(frase, W ? 25 : 19, L - 80).forEach((l, i) => {
    f.titulo(l, { x: L / 2, y, tam: W ? 25 : 19, inicio: 0.6 + k * 0.7 + i * 0.3, ciclo: 17, pincel: i === 0, max: L - 60 })
    y += W ? 44 : 34
  }))
  return f
}

// ---------- saída ----------

const nomes = (id) => [`${id}-larga.svg`, `${id}-estreita.svg`]

// Roda todo dia na Action. Só mexe no que depende das contribuições.
async function gerarRoda(pasta) {
  const resumo = resumir(await dadosDoPerfil(C.usuario))
  mkdirSync(pasta, { recursive: true })
  for (const m of Object.keys(MONTAGENS)) writeFileSync(`${pasta}/roda-${m}.svg`, painelRoda(preparar(m), resumo).svg())
  const desenhos = { mapa, ritmo, ultima }
  for (const m of Object.keys(MONTAGENS))
    for (const id of linhasDeWidgets(C.widgets.mostrar)) writeFileSync(`${pasta}/${id}-${m}.svg`, desenhos[id](preparar(m), resumo, C.widgets).svg())
  console.log(`Roda em ${resumo.nivel}/8, ${resumo.ativos} dias ativos, ${resumo.totalAno} contribuições em 12 meses.`)
}

function gerarFatias() {
  const pasta = new URL('fatias/', raiz)
  // Começo com a pasta vazia, para não sobrar fatia de um projeto ou link que você tirou.
  rmSync(pasta, { recursive: true, force: true })
  mkdirSync(pasta, { recursive: true })
  const lista = [['banner', banner], ...C.links.map((_, i) => [`link-${i + 1}`, (M) => botao(M, i)]), ['bio', bio], ['projetos', projetos],
    ...C.projetos.itens.map((_, i) => [`projeto-${i + 1}`, (M) => projeto(M, i)]), ['ferramentas', ferramentas], ['final', final]]
  for (const m of Object.keys(MONTAGENS)) {
    const M = preparar(m)
    for (const [id, desenhar] of lista) writeFileSync(new URL(`${id}-${m}.svg`, pasta), desenhar(M).svg())
  }
}

// O README é só a pilha de fatias. O align="top" e a falta de espaços entre as imagens são o que evita frestas,
// então não quebre essa linha. O <picture> escolhe entre a versão de computador e a de celular.
function gerarReadme() {
  const img = (id, alt, w = '100%', base = 'fatias/') => {
    const [larga, estreita] = nomes(id)
    return `<picture><source media="(max-width: 1011px)" srcset="${base}${estreita}"><img align="top" width="${w}" src="${base}${larga}" alt="${escapar(alt)}"></picture>`
  }
  const link = (url, dentro) => `<a href="${url}">${dentro}</a>`
  const partes = [
    img('banner', C.nome),
    ...C.links.map((l, i) => link(l.url, img(`link-${i + 1}`, l.texto, `${100 / C.links.length}%`))),
    img('bio', `${C.bio.titulo}. ${C.bio.paragrafos.join(' ')}`),
    img('roda', `${C.roda.titulo}. ${C.roda.legenda} Ao lado, minhas contribuições por semana nos últimos 12 meses.`, '100%', RODA_URL),
    ...linhasDeWidgets(C.widgets.mostrar).map((id) => {
      const fatia = img(id, ALT[id](C.widgets), '100%', RODA_URL)
      return id === 'ultima' ? link(C.widgets.ultima.url ?? `https://github.com/${C.usuario}?tab=repositories`, fatia) : fatia
    }),
    img('projetos', C.projetos.titulo),
    ...C.projetos.itens.map((p, i) => link(p.url, img(`projeto-${i + 1}`, `${p.nome}. ${p.texto}`))),
    img('ferramentas', `${C.ferramentas.titulo}: ${C.ferramentas.icones.map(([, nome]) => nome).join(', ')}. ${C.ferramentas.texto}`),
    img('final', C.final.join(' ')),
  ]
  writeFileSync(new URL('README.md', raiz), `<!-- Gerado por scripts/gerar-perfil.mjs. Para mudar um texto ou link, edite conteudo.json. Quer montar um igual? https://github.com/Daniel-Void/Daniel-Void/blob/main/GUIA.md -->\n<p align="center">${partes.join('')}</p>\n`)
}

// O GitHub só mostra o resultado depois do push. A prévia junta tudo numa página local, com números inventados.
async function gerarPrevia() {
  process.env.DADOS = fileURLToPath(new URL('scripts/dados-exemplo.json', raiz))
  await gerarRoda(fileURLToPath(new URL('painel', raiz)))
  const pilha = readFileSync(new URL('README.md', raiz), 'utf8').replaceAll(RODA_URL, 'painel/')
  writeFileSync(new URL('previa.html', raiz), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prévia do perfil</title>
<style>body{margin:24px 0;background:#0d1117}p{max-width:846px;margin:auto;font:16px/1.5 sans-serif}</style>${pilha}`)
  console.log('Abra o previa.html no navegador. Estreite a janela para ver a versão de celular.')
}

const [modo, pasta] = process.argv.slice(2)
if (modo === 'roda') await gerarRoda(pasta ?? 'painel')
else {
  gerarFatias()
  gerarReadme()
  if (modo === 'previa') await gerarPrevia()
}
