// Coloca a sua arte no perfil.
//   node scripts/preparar-arte.mjs LUGAR imagem.png [--niveis 45,120,200] [--folga 0.45]
// Ele redimensiona, transforma em três tons, salva em artes/ e já liga a arte no conteudo.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { encaixar, lerPng, tracar } from './tracar.mjs'

process.on('uncaughtException', (e) => { console.error(`\n${e.constructor === Error ? e.message : e.stack}\n`); process.exit(1) })

const raiz = new URL('../', import.meta.url)

// O tamanho da caixa de cada lugar. "recorte" é figura com fundo transparente; "cena" é imagem inteira, sem transparência.
const LUGARES = {
  banner: { caixa: [846, 282], tipo: 'cena' },
  bio: { caixa: [736, 1076], tipo: 'cena' },
  roda: { caixa: [256, 256], tipo: 'roda' },
  projetos: { caixa: [900, 889], tipo: 'recorte', ancora: [0.85, 1] },
  ferramentas: { caixa: [100, 112], tipo: 'pixel' },
  final: { caixa: [485, 813], tipo: 'recorte', ancora: [0.5, 0.5] },
}
const TONS = ['#55534D', '#A19D92', '#F2EFE6']

const opcoes = {}, soltos = []
for (let i = 2; i < process.argv.length; i++) process.argv[i].startsWith('--') ? (opcoes[process.argv[i].slice(2)] = process.argv[++i]) : soltos.push(process.argv[i])
const [lugar, ...arquivos] = soltos, L = LUGARES[lugar]
if (!L || !arquivos.length) {
  console.log(`Uso: node scripts/preparar-arte.mjs LUGAR imagem.png\nLugares: ${Object.keys(LUGARES).join(', ')}`)
  process.exit(1)
}

// Três cortes de brilho viram três tons. Se a arte sair escura demais, baixe os números; se sair lavada, aumente.
const niveis = (opcoes.niveis ?? '60,130,200').split(',').map(Number)
const ajuste = { folga: Number(opcoes.folga ?? 0.45), area: 1.5 }
const imagens = arquivos.map((a) => lerPng(readFileSync(a)))
const temFundo = (img) => { for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i] < 250) return false; return true }

// Pixel art: guardo cada quadro em faixas horizontais da mesma cor, sem suavizar.
function pixelArt() {
  const [w, h] = L.caixa, cores = []
  const quadros = imagens.map((img) => {
    const e = Math.min(w / img.w, h / img.h), ox = Math.floor((w - img.w * e) / 2), oy = Math.floor(h - img.h * e), faixas = {}
    const cor = (x, y) => {
      const sx = Math.floor((x - ox + 0.5) / e), sy = Math.floor((y - oy + 0.5) / e)
      if (sx < 0 || sy < 0 || sx >= img.w || sy >= img.h) return null
      const o = (sy * img.w + sx) * 4
      return img.rgba[o + 3] < 128 ? null : '#' + [0, 1, 2].map((k) => Math.min(255, Math.round(img.rgba[o + k] / 17) * 17).toString(16).padStart(2, '0')).join('')
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w;) {
      const c = cor(x, y), de = x
      while (x < w && cor(x, y) === c) x++
      if (!c) continue
      if (!cores.includes(c)) cores.push(c)
      const k = cores.indexOf(c)
      faixas[k] = (faixas[k] ?? '') + `M${de} ${y}h${x - de}v1h${de - x}z`
    }
    return faixas
  })
  return { w, h, cores, quadros }
}

function desenhar() {
  if (L.tipo === 'pixel') return pixelArt()
  const img = imagens[0]
  if (L.tipo !== 'cena' && temFundo(img)) console.log('Aviso: essa imagem não tem transparência, então vai aparecer um retângulo. Tire o fundo antes para ficar melhor.')
  const g = encaixar(img, L.caixa, { cobrir: L.tipo === 'cena', ancora: L.ancora })
  if (L.tipo === 'roda') return { base: tracar(g.alfa, g.W, g.H, 128, ajuste), luz: tracar(g.brilho, g.W, g.H, niveis[1], ajuste) }
  const p = niveis.map((v, i) => [TONS[i], tracar(g.brilho, g.W, g.H, v, ajuste)])
  const [w, h] = L.caixa
  return L.tipo === 'recorte' ? { w, h, sil: tracar(g.alfa, g.W, g.H, 128, { ...ajuste, area: 6 }), p } : { w, h, p }
}

const nome = basename(arquivos[0]).replace(/\.png$/i, '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').toLowerCase()
const saida = JSON.stringify(desenhar()), kb = Math.round(saida.length / 1024)
mkdirSync(new URL('artes/', raiz), { recursive: true })
writeFileSync(new URL(`artes/${nome}.json`, raiz), saida)

const caminho = new URL('conteudo.json', raiz), texto = readFileSync(caminho, 'utf8'), C = JSON.parse(texto)
C.artes = { ...C.artes, [lugar]: nome }
// Troco só a linha das artes, para não mexer na formatação do resto do seu arquivo.
writeFileSync(caminho, /"artes": \{[^}]*\}/.test(texto)
  ? texto.replace(/"artes": \{[^}]*\}/, () => `"artes": ${JSON.stringify(C.artes).replaceAll('":', '": ').replaceAll(',"', ', "').replace('{', '{ ').replace(/\}$/, ' }')}`)
  : JSON.stringify(C, null, 2) + '\n')
console.log(`Pronto: artes/${nome}.json, ${kb} KB, ligada em "${lugar}". Para ver: node scripts/gerar-perfil.mjs previa`)
if (kb > 350) console.log('Ficou pesada. Rode de novo com --folga 0.8 para simplificar o traço.')
