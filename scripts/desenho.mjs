// Peças de desenho usadas por todas as fatias: letras em traçado, nanquim, bordas e animações.
import { readFileSync } from 'node:fs'

export const forma = (nome) => JSON.parse(readFileSync(new URL(`./formas/${nome}.json`, import.meta.url)))
export const COR = { fundo: '#000', osso: '#E8E4D8', claro: '#F2EFE6', apagado: '#A9A498', linha: '#3A3833', ouro: '#D4A84B', brilho: '#F6DE9C' }
export const n = (v) => String(Number(v.toFixed(2)))

const LETRAS = forma('letras')
const RESPINGOS = forma('respingos')

// Sorteio com semente: o desenho sai igual toda vez que o script roda.
export function sorteio(semente) {
  let s = semente * 2654435761 % 4294967296
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// ---------- letras ----------

const largura = (fonte, a, b) => {
  const f = LETRAS[fonte]
  return a === ' ' ? f.esp : (f.g[a]?.[0] ?? f.esp) + (f.k[a + b] ?? 0)
}

export function medir(texto, fonte, tam, folga = 0) {
  let x = 0
  for (let i = 0; i < texto.length; i++) x += (largura(fonte, texto[i], texto[i + 1] ?? '') * tam) / 1000 + (i < texto.length - 1 ? folga : 0)
  return x
}

export function quebrar(texto, fonte, tam, limite) {
  const linhas = [[]]
  for (const palavra of texto.split(' ')) {
    const atual = linhas.at(-1)
    if (atual.length && medir([...atual, palavra].join(' '), fonte, tam) > limite) linhas.push([palavra])
    else atual.push(palavra)
  }
  return linhas.map((l) => l.join(' '))
}

// Uma fatia: junta corpo, estilos e só as letras que ela usa.
export class Fatia {
  constructor({ w, h, x = 0, y, total, L, rotulo }) {
    Object.assign(this, { w, h, x, y, total, L, rotulo, corpo: [], defs: [], glifos: new Map(), css: new Map(), sorte: sorteio(Math.round(y * 7 + x + L)) })
  }
  add(...svg) { this.corpo.push(...svg); return this }
  estilo(nome, regra) { this.css.set(nome, regra) }

  glifo(fonte, c) {
    const chave = fonte + c
    if (!this.glifos.has(chave)) this.glifos.set(chave, [`g${this.glifos.size}`, LETRAS[fonte].g[c][1]])
    return this.glifos.get(chave)[0]
  }

  palavra(texto, fonte, folga = 0) {
    let x = 0, s = ''
    for (let i = 0; i < texto.length; i++) {
      if (texto[i] !== ' ' && LETRAS[fonte].g[texto[i]]) s += `<use href="#${this.glifo(fonte, texto[i])}"${x ? ` x="${Math.round(x)}"` : ''}/>`
      x += largura(fonte, texto[i], texto[i + 1] ?? '') + folga
    }
    return s
  }

  // Texto corrido: cada palavra surge na sua vez e depois passa uma onda calma.
  texto(texto, { x, y, tam, limite = 9999, fonte = 'texto', cor = COR.osso, altura = 1.5, inicio = 0.3, ancora = 'inicio', ciclo = 15 }) {
    this.estilo('palavra', `@keyframes surge{from{opacity:0;transform:translateY(420px)}}
@keyframes onda{0%,7%,100%{opacity:1;transform:translateY(0)}3.5%{opacity:.7;transform:translateY(-110px)}}
.p{animation:surge .7s cubic-bezier(.2,.7,.2,1) var(--e) backwards,onda ${ciclo}s ease-in-out calc(var(--e) + 5s) infinite}`)
    // estreita a coluna aos poucos para a última linha não ficar com uma palavra solta
    let linhas = quebrar(texto, fonte, tam, limite)
    for (let l = limite; linhas.length > 1 && medir(linhas.at(-1), fonte, tam) < limite * 0.36 && l > limite * 0.7; l -= 6) {
      const outra = quebrar(texto, fonte, tam, l)
      if (outra.length > linhas.length) break
      linhas = outra
    }
    let ordem = 0, s = ''
    linhas.forEach((linha, i) => {
      const lw = medir(linha, fonte, tam)
      let px = ancora === 'meio' ? x - lw / 2 : ancora === 'fim' ? x - lw : x
      for (const palavra of linha.split(' ')) {
        s += `<g transform="translate(${n(px)} ${n(y + i * tam * altura)}) scale(${n(tam / 10) / 100})"><g class="p" style="--e:${n(inicio + ordem++ * 0.035)}s">${this.palavra(palavra, fonte)}</g></g>`
        px += medir(palavra + ' ', fonte, tam)
      }
    })
    this.add(`<g fill="${cor}">${s}</g>`)
    return y + linhas.length * tam * altura
  }

  // Título: uma pincelada atravessa a faixa e as letras aparecem atrás dela. A pincelada volta de tempos em tempos.
  titulo(texto, { x, y, tam, folga = 0, inicio = 0.4, ancora = 'meio', ciclo = 13, fonte = 'titulo', cor = COR.osso, pincel = true }) {
    const f = (folga * 1000) / tam, lw = medir(texto, fonte, tam, folga)
    const x0 = ancora === 'meio' ? x - lw / 2 : ancora === 'fim' ? x - lw : x
    const ida = 0.075 * ciclo, id = `pincel${this.css.size}`
    this.estilo('letra', `@keyframes risca{from{opacity:0;transform:translate(-60px,40px)}}
.t{animation:risca .3s ease-out var(--e) backwards}`)
    let s = '', px = 0
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i]
      if (c !== ' ') s += `<g transform="translate(${n(x0 + (px * tam) / 1000)} ${n(y)}) scale(${n(tam / 10) / 100})"><g class="t" style="--e:${n(inicio + 0.42 * ida + 0.45 * ida * ((px * tam) / 1000 / lw))}s"><use href="#${this.glifo(fonte, c)}"/></g></g>`
      px += largura(fonte, c, texto[i + 1] ?? '') + f
    }
    this.add(`<g fill="${cor}">${s}</g>`)
    if (!pincel) return lw
    // a tinta cresce da esquerda, cobre o título e recolhe para a direita, revelando as letras
    const bw = lw + tam * 1.6, bh = tam * 1.2, xi = x0 - tam * 0.8
    this.estilo(id, `@keyframes ${id}{0%{transform:translateX(${n(xi)}px) scaleX(0);animation-timing-function:cubic-bezier(.5,0,.3,1)}3%{transform:translateX(${n(xi)}px) scaleX(1);animation-timing-function:cubic-bezier(.6,0,.4,1)}7.5%,100%{transform:translateX(${n(xi + bw)}px) scaleX(0)}}
.${id}{transform:scaleX(0);animation:${id} ${ciclo}s ${n(inicio)}s infinite}`)
    this.add(`<g transform="translate(0 ${n(y - tam * 0.96)})"><path class="${id}" fill="${COR.osso}" d="${pincelada(bw, bh, this.sorte)}"/></g>`)
    return lw
  }

  // Respingos do próprio banner, em posição global: continuam de uma fatia para a outra.
  fundo(respingos) {
    for (const [g, x, y, s, op, espelho] of respingos) {
      const r = RESPINGOS[g], w = r.w * s, h = r.h * s
      if (y + h < this.y || y > this.y + this.h || x + w < this.x || x > this.x + this.w) continue
      this.add(`<path fill="${COR.osso}" opacity="${op}" transform="translate(${n(x - this.x + (espelho ? w : 0))} ${n(y - this.y)}) scale(${espelho ? -s : s} ${s})" d="${r.p}"/>`)
    }
  }

  // Lascas de tinta caindo na mesma inclinação dos riscos do banner.
  lascas(quantas, op = 0.55) {
    this.estilo('lasca', `@keyframes cai{0%{transform:translate(0,0);opacity:0}15%,70%{opacity:var(--o)}100%{transform:translate(-92px,118px);opacity:0}}
.l{opacity:0;animation:cai var(--c) linear var(--e) infinite}`)
    let s = ''
    for (let i = 0; i < quantas; i++) {
      const x = 40 + this.sorte() * (this.w - 20), y = -30 + this.sorte() * Math.max(10, this.h - 90), t = 5 + this.sorte() * 12
      s += `<g transform="translate(${n(x)} ${n(y)})"><path class="l" style="--c:${n(6 + this.sorte() * 7)}s;--e:-${n(this.sorte() * 12)}s;--o:${n(op * (0.45 + this.sorte() * 0.55))}" d="M0 0L-${n(t * 0.78)} ${n(t)}L-${n(t * 0.6)} ${n(t * 0.6)}Z"/></g>`
    }
    this.add(`<g fill="${COR.osso}">${s}</g>`)
  }

  svg() {
    const letras = [...this.glifos.values()].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" preserveAspectRatio="none" role="img" aria-label="${escapar(this.rotulo)}">
<style>${[...this.css.values()].join('\n')}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><clipPath id="borda"><path d="${borda(this)}"/></clipPath>${letras}${this.defs.join('')}</defs>
<g clip-path="url(#borda)"><rect x="-1" y="-1" width="${this.w + 2}" height="${this.h + 2}" fill="${COR.fundo}"/>
${this.corpo.join('\n')}</g>
</svg>
`
  }
}

export const escapar = (t) => t.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

// ---------- nanquim ----------

// Borda rasgada calculada pela altura global, para o contorno continuar exato entre duas fatias.
const PASSO = 5
function recuo(lado, i) {
  const r = sorteio(i * 13 + lado * 977 + 5)(), g = sorteio(Math.floor(i / 7) * 31 + lado * 77)()
  return 1.2 + r * 2.6 + g * 2.6 + (r > 0.93 ? 5 : 0)
}
function lateral(lado, y) {
  const i = Math.floor(y / PASSO), t = y / PASSO - i
  return recuo(lado, i) * (1 - t) + recuo(lado, i + 1) * t
}
function borda({ w, h, x, y, total, L }) {
  const esq = x === 0, dir = x + w >= L, topo = y === 0, base = y + h >= total
  const ys = [0]
  for (let g = Math.ceil((y + 0.01) / PASSO) * PASSO; g < y + h; g += PASSO) ys.push(g - y)
  ys.push(h)
  const cx = (lado, py) => lateral(lado, py + y)
  const pontos = []
  const emX = []
  for (let g = 0; g <= w; g += PASSO) emX.push(g)
  if (topo) emX.forEach((g) => pontos.push([g, lateral(3, g + x)])); else pontos.push([-2, -2], [w + 2, -2])
  ys.forEach((py) => pontos.push([dir ? w - cx(2, py) : w + 2, topo && py === 0 ? lateral(3, w + x) : base && py === h ? h - lateral(4, w + x) : py === h ? h + 2 : py]))
  if (base) [...emX].reverse().forEach((g) => pontos.push([g, h - lateral(4, g + x)])); else pontos.push([w + 2, h + 2], [-2, h + 2])
  ;[...ys].reverse().forEach((py) => pontos.push([esq ? cx(1, py) : -2, topo && py === 0 ? lateral(3, x) : base && py === h ? h - lateral(4, x) : py === 0 ? -2 : py]))
  return 'M' + pontos.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z'
}

// Pincelada seca: feixe de cerdas com pontas desencontradas.
export function pincelada(w, h, r) {
  let d = ''
  const cerdas = 21
  for (let i = 0; i < cerdas; i++) {
    // as cerdas das pontas são mais curtas e o traço sobe um pouco para a direita
    const t = i / (cerdas - 1), borda = Math.abs(t - 0.5) ** 3 * 5, sobe = h * 0.1
    const y = t * h + sobe / 2, e = (h / cerdas) * (0.7 + r() * 0.9)
    const a = w * (borda * 0.14 + r() * 0.07), b = w * (1 - borda * 0.2 - r() * 0.13)
    d += `M${n(a)} ${n(y + e / 2)}L${n(a + w * 0.05)} ${n(y)}L${n(w * 0.5)} ${n(y - sobe * 0.6)}L${n(b)} ${n(y - sobe + e * 0.3)}L${n(b - w * 0.06)} ${n(y - sobe + e)}L${n(w * 0.45)} ${n(y + e - sobe * 0.5)}Z`
  }
  return d
}

// Risco fino e irregular, usado em sublinhados e divisórias.
export function risco(w, e, r) {
  let cima = '', baixo = ''
  for (let i = 0; i <= 14; i++) {
    const x = (i / 14) * w, t = Math.sin((i / 14) * Math.PI) ** 0.35 * e
    cima += `${i ? 'L' : 'M'}${n(x)} ${n(-t * (0.3 + r() * 0.35))}`
    baixo = `L${n(x)} ${n(t * (0.3 + r() * 0.35))}` + baixo
  }
  return cima + baixo + 'Z'
}

export const tons = (niveis) => niveis.map(([cor, d]) => `<path fill-rule="evenodd" fill="${cor}" d="${d}"/>`).join('')

// Contador: cada algarismo rola até o valor, e a última casa repete o rolar de tempos em tempos.
export function contador(f, valor, { x, y, tam, fonte, cor = COR.osso, inicio }) {
  let px = x
  ;[...String(valor)].forEach((c, i) => {
    const w = (/\d/.test(c) ? Math.max(...'0123456789'.split('').map((d) => medir(d, fonte, tam))) : medir(c, fonte, tam)), alt = tam * 1.15
    const cen = (d) => (w - medir(d, fonte, tam)) / 2
    if (!/\d/.test(c)) { f.add(`<g fill="${cor}" transform="translate(${n(px)} ${n(y)}) scale(${n(tam / 10) / 100})">${f.palavra(c, fonte)}</g>`); px += w; return }
    const alvo = +c + 10, id = `rl${f.css.size}`
    f.defs.push(`<clipPath id="c${id}"><rect x="${n(px - 1)}" y="${n(y - tam * 0.86)}" width="${n(w + 2)}" height="${n(tam * 1.04)}"/></clipPath>`)
    f.estilo(id, `@keyframes ${id}{0%{transform:translateY(0)}9%,100%{transform:translateY(-${n(alvo * alt)}px)}}
.${id}{transform:translateY(-${n(alvo * alt)}px);animation:${id} 22s cubic-bezier(.15,.8,.15,1) ${n(inicio + i * 0.18)}s infinite backwards}`)
    let fita = ''
    for (let d = 0; d <= alvo; d++) fita += `<g transform="translate(${n(px + cen(String(d % 10)))} ${n(y + d * alt)}) scale(${n(tam / 10) / 100})">${f.palavra(String(d % 10), fonte)}</g>`
    f.add(`<g clip-path="url(#c${id})" fill="${cor}"><g class="${id}">${fita}</g></g>`)
    px += w
  })
  return px - x
}
