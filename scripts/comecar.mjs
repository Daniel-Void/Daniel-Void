// Prepara a sua cópia: tira o que é meu (textos, artes e imagens) e coloca um modelo com o seu usuário.
//   node scripts/comecar.mjs seu-usuario "Seu Nome"
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const raiz = new URL('../', import.meta.url), em = (p) => new URL(p, raiz)
const [usuario, nome] = process.argv.slice(2)
if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(usuario ?? '')) {
  console.log('Uso: node scripts/comecar.mjs seu-usuario "Seu Nome"')
  process.exit(1)
}
// Só apago quando os textos ainda são os meus. Se você já começou, nada seu é perdido.
const atual = JSON.parse(readFileSync(em('conteudo.json')))
if (atual.usuario !== 'Daniel-Void') {
  console.log(`Esta cópia já é de ${atual.usuario}. Não mexi em nada: agora é só editar o conteudo.json.`)
  process.exit(1)
}

rmSync(em('artes/'), { recursive: true, force: true })
for (const a of readdirSync(raiz)) if (a.endsWith('.png')) rmSync(em(encodeURIComponent(a)))
const modelo = JSON.parse(readFileSync(em('conteudo.exemplo.json')))
const texto = readFileSync(em('conteudo.exemplo.json'), 'utf8')
  .replaceAll(JSON.stringify(modelo.nome), () => JSON.stringify(nome ?? usuario)).replaceAll('seu-usuario', usuario)
writeFileSync(em('conteudo.json'), texto)
execFileSync(process.execPath, [fileURLToPath(em('scripts/gerar-perfil.mjs'))], { stdio: 'inherit' })
console.log(`Pronto, ${nome ?? usuario}. Agora abra o conteudo.json e troque os textos pelos seus.`)
