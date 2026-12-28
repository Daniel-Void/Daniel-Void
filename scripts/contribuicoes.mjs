// Lê os dados públicos do perfil: o calendário de contribuições, ano a ano, e os repositórios públicos.
import { readFileSync } from 'node:fs'

const USUARIO = 'Daniel-Void'
const DIA = 864e5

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

// A data de um projeto é a do último commit na branch principal, e não a do último push em qualquer branch.
async function buscarProjetos() {
  const usuario = await consultar(
    `query($u:String!){user(login:$u){repositories(first:50,privacy:PUBLIC,isFork:false,ownerAffiliations:OWNER){nodes{
      name primaryLanguage{name} defaultBranchRef{target{... on Commit{committedDate}}}}}}}`,
    { u: USUARIO },
  )
  return usuario.repositories.nodes
    .filter((r) => r.defaultBranchRef && r.name !== USUARIO)
    .map((r) => ({ nome: r.name, linguagem: r.primaryLanguage?.name ?? '', data: r.defaultBranchRef.target.committedDate.slice(0, 10) }))
    .sort((a, b) => b.data.localeCompare(a.data))
}

// Dias seguidos com contribuição. O dia de hoje só conta quando já tem alguma, para a sequência não zerar de madrugada.
function sequencias(dias) {
  let recorde = { dias: 0 }, atual = { dias: 0 }
  dias.forEach((d, i) => {
    if (d.total > 0) atual = { dias: atual.dias + 1, de: atual.dias ? atual.de : d.data, ate: d.data }
    else if (i < dias.length - 1) atual = { dias: 0 }
    if (atual.dias > recorde.dias) recorde = atual
  })
  return { atual, recorde }
}

// DADOS=arquivo.json permite testar o desenho sem chamar a API.
export async function dadosDoPerfil() {
  if (process.env.DADOS) return JSON.parse(readFileSync(process.env.DADOS))
  return { dias: await buscarDias(), projetos: await buscarProjetos() }
}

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
