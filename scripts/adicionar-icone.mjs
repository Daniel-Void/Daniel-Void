// Baixa um ícone do Simple Icons para usar em "ferramentas".
//   node scripts/adicionar-icone.mjs docker php nodedotjs
// O nome é o que aparece no endereço do ícone em https://simpleicons.org.
import { readFileSync, writeFileSync } from 'node:fs'

const caminho = new URL('formas/icones.json', import.meta.url), icones = JSON.parse(readFileSync(caminho))
if (process.argv.length < 3) console.log(`Uso: node scripts/adicionar-icone.mjs NOME\nJá tenho: ${Object.keys(icones).join(', ')}`)
for (const nome of process.argv.slice(2)) {
  const r = await fetch(`https://cdn.jsdelivr.net/npm/simple-icons/icons/${encodeURIComponent(nome)}.svg`).catch(() => null)
  if (!r) { console.log('Sem conexão com a internet. Tente de novo.'); process.exitCode = 1; break }
  // Só aceito letras de comando e números, que é tudo que um path de ícone precisa ter.
  const d = r.ok && (await r.text()).match(/ d="([\d\s.,a-zA-Z-]+)"/)?.[1]
  if (!d) { console.log(`Não achei "${nome}". Confira o nome em https://simpleicons.org`); process.exitCode = 1; continue }
  icones[nome] = d
  console.log(`Pronto: use ["${nome}", "Nome que aparece"] em ferramentas.icones`)
}
writeFileSync(caminho, JSON.stringify(icones))
