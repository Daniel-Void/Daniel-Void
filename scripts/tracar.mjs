// Transforma PNG em desenho vetorial (path), sem instalar nada.
// Faço isso porque o GitHub mostra SVG animado, mas uma foto embutida dentro dele pesa e nem todo navegador carrega.
import { inflateSync } from 'node:zlib'

// ---------- leitura do PNG ----------

export function lerPng(arquivo) {
  if (arquivo.readUInt32BE(0) !== 0x89504e47) throw new Error('Esse arquivo não é PNG. Abra a imagem em qualquer editor e exporte como PNG.')
  let pos = 8, w, h, bits, tipo, entrelacado, paleta, alfa, blocos = []
  while (pos < arquivo.length) {
    const tam = arquivo.readUInt32BE(pos), nome = arquivo.toString('latin1', pos + 4, pos + 8), d = arquivo.subarray(pos + 8, pos + 8 + tam)
    if (nome === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bits = d[8]; tipo = d[9]; entrelacado = d[12] }
    else if (nome === 'PLTE') paleta = d
    else if (nome === 'tRNS') alfa = d
    else if (nome === 'IDAT') blocos.push(d)
    pos += tam + 12
  }
  if (bits !== 8 || entrelacado) throw new Error('Só leio PNG de 8 bits sem entrelaçamento. Exporte de novo com essas opções.')
  const canais = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo], linha = w * canais, bruto = inflateSync(Buffer.concat(blocos))
  const px = new Uint8Array(linha * h)
  // Cada linha do PNG vem filtrada em relação à vizinha. Aqui eu desfaço o filtro.
  for (let y = 0; y < h; y++) {
    const filtro = bruto[y * (linha + 1)]
    for (let i = 0; i < linha; i++) {
      const a = i >= canais ? px[y * linha + i - canais] : 0, b = y ? px[(y - 1) * linha + i] : 0, c = y && i >= canais ? px[(y - 1) * linha + i - canais] : 0
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      const soma = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filtro]
      px[y * linha + i] = bruto[y * (linha + 1) + 1 + i] + soma
    }
  }
  const rgba = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * canais, v = px[o]
    const cor = tipo === 3 ? [paleta[v * 3], paleta[v * 3 + 1], paleta[v * 3 + 2], alfa?.[v] ?? 255]
      : tipo === 0 ? [v, v, v, 255] : tipo === 4 ? [v, v, v, px[o + 1]] : [v, px[o + 1], px[o + 2], tipo === 6 ? px[o + 3] : 255]
    rgba.set(cor, i * 4)
  }
  return { w, h, rgba }
}

// ---------- ajuste do tamanho ----------

// Devolve o brilho e a transparência já no tamanho da caixa, com o dobro da resolução para o traço sair liso.
//   cobrir: preenche a caixa e corta o que sobra. Sem cobrir: a figura inteira cabe, encostada onde "ancora" manda.
export function encaixar(img, caixa, { cobrir = false, ancora = [0.5, 0.5] } = {}) {
  let x0 = 0, y0 = 0, x1 = img.w, y1 = img.h
  if (!cobrir) {
    // Ignoro a sobra transparente em volta da figura.
    x0 = img.w; y0 = img.h; x1 = 0; y1 = 0
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.rgba[(y * img.w + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x >= x1) x1 = x + 1
      if (y < y0) y0 = y; if (y >= y1) y1 = y + 1
    }
    if (x1 <= x0) throw new Error('A imagem está toda transparente.')
  }
  const W = caixa[0] * 2, H = caixa[1] * 2, iw = x1 - x0, ih = y1 - y0
  const e = cobrir ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih)
  const ox = (W - iw * e) * ancora[0], oy = (H - ih * e) * ancora[1]
  const brilho = new Float32Array(W * H), alfa = new Float32Array(W * H)
  // Ao reduzir, tiro a média da área; ao ampliar, misturo os vizinhos.
  const passos = Math.max(2, Math.ceil(1 / e))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sb = 0, sa = 0
    for (let j = 0; j < passos; j++) for (let i = 0; i < passos; i++) {
      const sx = (x + (i + 0.5) / passos - ox) / e - 0.5, sy = (y + (j + 0.5) / passos - oy) / e - 0.5
      const fx = Math.floor(sx), fy = Math.floor(sy), tx = sx - fx, ty = sy - fy
      for (const [dx, dy, peso] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
        const cx = fx + dx, cy = fy + dy
        if (cx < 0 || cy < 0 || cx >= iw || cy >= ih) continue
        const o = ((cy + y0) * img.w + cx + x0) * 4, a = (img.rgba[o + 3] / 255) * peso
        sb += (img.rgba[o] * 0.299 + img.rgba[o + 1] * 0.587 + img.rgba[o + 2] * 0.114) * a
        sa += 255 * a
      }
    }
    brilho[y * W + x] = sb / passos ** 2; alfa[y * W + x] = sa / passos ** 2
  }
  return { W, H, brilho: suavizar(brilho, W, H), alfa: suavizar(alfa, W, H) }
}

function suavizar(v, W, H) {
  const passada = (a, dx, dy) => a.map((c, i) => {
    const x = i % W, y = (i - x) / W, em = (k) => a[Math.min(H - 1, Math.max(0, y + dy * k)) * W + Math.min(W - 1, Math.max(0, x + dx * k))]
    return c * 0.4 + (em(-1) + em(1)) * 0.24 + (em(-2) + em(2)) * 0.06
  })
  return passada(passada(v, 1, 0), 0, 1)
}

// ---------- traçado ----------

// Contorna tudo que passa do nível (marching squares) e simplifica a linha.
//   folga: quanto o traço pode se afastar do original. Maior deixa o arquivo mais leve.
//   area: manchas menores que isso somem.
export function tracar(v, W, H, nivel, { folga = 0.45, area = 1.5 } = {}) {
  const em = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : v[y * W + x])
  const proximo = new Map(), L = W + 3
  // Uma aresta da grade vira um número: horizontal (0) ou vertical (1), saindo do ponto x, y.
  const id = (x, y, vertical) => ((y + 1) * L + x + 1) * 2 + vertical
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a = em(x, y) > nivel, b = em(x + 1, y) > nivel, c = em(x + 1, y + 1) > nivel, d = em(x, y + 1) > nivel
    if (a === b && b === c && c === d) continue
    const topo = id(x, y, 0), dir = id(x + 1, y, 1), base = id(x, y + 1, 0), esq = id(x, y, 1)
    // Ando sempre com a parte clara à direita, então cada aresta tem uma única continuação.
    const voltas = [[esq, topo, a, d, b], [topo, dir, b, a, c], [dir, base, c, b, d], [base, esq, d, c, a]]
    const claros = a + b + c + d
    if (claros === 1 || (claros === 2 && a === c)) { for (const [de, para, eu] of voltas) if (eu) proximo.set(para, de) }
    else if (claros === 3) { for (const [de, para, eu] of voltas) if (!eu) proximo.set(de, para) }
    else if (a && b) proximo.set(dir, esq)
    else if (b && c) proximo.set(base, topo)
    else if (c && d) proximo.set(esq, dir)
    else proximo.set(topo, base)
  }
  const ponto = (k) => {
    const vertical = k % 2, p = (k - vertical) / 2, x = (p % L) - 1, y = Math.floor(p / L) - 1
    const a = em(x, y), b = vertical ? em(x, y + 1) : em(x + 1, y), t = (nivel - a) / (b - a)
    return vertical ? [(x + 0.5) / 2, (y + 0.5 + t) / 2] : [(x + 0.5 + t) / 2, (y + 0.5) / 2]
  }
  let d = ''
  while (proximo.size) {
    const inicio = proximo.keys().next().value, volta = []
    for (let k = inicio; k !== undefined && proximo.has(k);) { const prox = proximo.get(k); volta.push(ponto(k)); proximo.delete(k); k = prox }
    let soma = 0
    volta.forEach(([x, y], i) => { const [u, w] = volta[(i + 1) % volta.length]; soma += x * w - u * y })
    if (volta.length < 4 || Math.abs(soma) / 2 < area) continue
    const meio = volta.length >> 1
    const pts = [...simplificar(volta.slice(0, meio + 1), folga).slice(0, -1), ...simplificar([...volta.slice(meio), volta[0]], folga).slice(0, -1)].map((p) => p.map((c) => Math.round(c * 10)))
    if (pts.length < 3) continue
    d += `M${num(pts[0][0])} ${num(pts[0][1])}l` + pts.slice(1).map(([x, y], i) => `${num(x - pts[i][0])} ${num(y - pts[i][1])}`).join(' ').replaceAll(' -', '-') + 'z'
  }
  return d
}

const num = (v) => String(v / 10).replace(/^(-?)0\./, '$1.')

// Ramer-Douglas-Peucker: tira os pontos que quase não mudam o contorno.
function simplificar(p, folga) {
  const fica = new Uint8Array(p.length), pilha = [[0, p.length - 1]]
  fica[0] = fica[p.length - 1] = 1
  while (pilha.length) {
    const [i, j] = pilha.pop(), dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1], c = Math.hypot(dx, dy)
    let longe = 0, qual = -1
    for (let k = i + 1; k < j; k++) {
      const u = p[k][0] - p[i][0], w = p[k][1] - p[i][1], dist = c > 1e-9 ? Math.abs(dx * w - dy * u) / c : Math.hypot(u, w)
      if (dist > longe) { longe = dist; qual = k }
    }
    if (longe > folga) { fica[qual] = 1; pilha.push([i, qual], [qual, j]) }
  }
  return p.filter((_, i) => fica[i])
}
