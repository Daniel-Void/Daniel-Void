// Aqui eu busco os números: o calendário de contribuições, ano a ano, e os repositórios públicos.
// A consulta usa o GITHUB_TOKEN que a própria Action recebe, então você não precisa criar chave nenhuma.
import { readFileSync } from 'node:fs'

const DIA = 864e5

async function consultar(usuario, query, variables) {
  const resposta = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': usuario },
    body: JSON.stringify({ query, variables: { u: usuario, ...variables } }),
  })
  const corpo = await resposta.json()
  if (corpo.errors?.some((e) => e.type === 'NOT_FOUND')) throw new Error(`Não achei o usuário "${usuario}" no GitHub. Confira o campo "usuario" em conteudo.json.`)
  if (!resposta.ok || corpo.errors) throw new Error(JSON.stringify(corpo.errors ?? corpo))
  return corpo.data.user
}

// A API devolve no máximo um ano por consulta, por isso o laço começa no ano em que a conta foi criada.
async function buscarDias(usuario) {
  const { createdAt } = await consultar(usuario, 'query($u:String!){user(login:$u){createdAt}}')
  const agora = new Date()
  const dias = new Map()
  for (let ano = new Date(createdAt).getUTCFullYear(); ano <= agora.getUTCFullYear(); ano++) {
    const fim = new Date(Date.UTC(ano, 11, 31, 23, 59, 59))
    const resposta = await consultar(
      usuario,
      `query($u:String!,$de:DateTime!,$ate:DateTime!){user(login:$u){contributionsCollection(from:$de,to:$ate){
        contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`,
      { de: `${ano}-01-01T00:00:00Z`, ate: (fim < agora ? fim : agora).toISOString() },
    )
    for (const semana of resposta.contributionsCollection.contributionCalendar.weeks)
      for (const dia of semana.contributionDays) dias.set(dia.date, dia.contributionCount)
  }
  return [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([data, total]) => ({ data, total }))
}

// Uso a data do último commit na branch principal. A do último push mudaria até com uma branch de teste.
async function buscarProjetos(usuario) {
  const resposta = await consultar(
    usuario,
    `query($u:String!){user(login:$u){repositories(first:50,privacy:PUBLIC,isFork:false,ownerAffiliations:OWNER){nodes{
      name primaryLanguage{name} defaultBranchRef{target{... on Commit{committedDate}}}}}}}`,
  )
  return resposta.repositories.nodes
    .filter((r) => r.defaultBranchRef && r.name !== usuario)
    .map((r) => ({ nome: r.name, linguagem: r.primaryLanguage?.name ?? '', data: r.defaultBranchRef.target.committedDate.slice(0, 10) }))
    .sort((a, b) => b.data.localeCompare(a.data))
}

// Dias seguidos com contribuição. Hoje só conta quando já tem alguma, senão a sequência zeraria toda madrugada.
function sequencias(dias) {
  let recorde = { dias: 0 }, atual = { dias: 0 }
  dias.forEach((d, i) => {
    if (d.total > 0) atual = { dias: atual.dias + 1, de: atual.dias ? atual.de : d.data, ate: d.data }
    else if (i < dias.length - 1) atual = { dias: 0 }
    if (atual.dias > recorde.dias) recorde = atual
  })
  return { atual, recorde }
}

// Com a variável DADOS apontando para um arquivo, uso os números dele e não chamo a API. É assim que a prévia funciona.
export async function dadosDoPerfil(usuario) {
  if (process.env.DADOS) return JSON.parse(readFileSync(process.env.DADOS))
  if (!process.env.GITHUB_TOKEN) throw new Error('Sem GITHUB_TOKEN. Na Action ele já vem pronto. No seu computador, use: node scripts/gerar-perfil.mjs previa')
  return { dias: await buscarDias(usuario), projetos: await buscarProjetos(usuario) }
}

// Transforma o calendário nos números que aparecem no desenho. A roda tem 8 raios, então ela conta de 8 em 8 dias ativos.
export function resumir({ dias, projetos }) {
  const ativos = dias.filter((d) => d.total > 0).length
  const ano = dias.slice(-364)
  const semanas = []
  for (let i = 0; i < ano.length; i += 7) {
    const bloco = ano.slice(i, i + 7)
    semanas.push({ inicio: bloco[0].data, total: bloco.reduce((s, d) => s + d.total, 0) })
  }
  const porDiaDaSemana = [0, 0, 0, 0, 0, 0, 0]
  for (const d of ano) porDiaDaSemana[new Date(d.data).getUTCDay()] += d.total
  const hoje = dias.at(-1).data
  return {
    ativos, nivel: ativos === 0 ? 0 : ((ativos - 1) % 8) + 1, voltas: Math.floor(ativos / 8),
    semanas, totalAno: ano.reduce((s, d) => s + d.total, 0),
    ano, porDiaDaSemana, ...sequencias(dias),
    projetos: projetos.map((p) => ({ ...p, ha: Math.max(0, Math.round((new Date(hoje) - new Date(p.data)) / DIA)) })),
  }
}
