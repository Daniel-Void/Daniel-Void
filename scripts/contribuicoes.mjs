// Lê o calendário de contribuições do perfil, ano a ano, desde a criação da conta.
import { readFileSync } from 'node:fs'

const USUARIO = 'Daniel-Void'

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

export async function resumoDoPerfil() {
  // DADOS=arquivo.json permite testar o desenho sem chamar a API.
  const dias = process.env.DADOS ? JSON.parse(readFileSync(process.env.DADOS)) : await buscarDias()
  const ativos = dias.filter((d) => d.total > 0).length
  const ano = dias.slice(-364)
  const semanas = []
  for (let i = 0; i < ano.length; i += 7) {
    const bloco = ano.slice(i, i + 7)
    semanas.push({ inicio: bloco[0].data, total: bloco.reduce((s, d) => s + d.total, 0) })
  }
  return { ativos, nivel: ativos === 0 ? 0 : ((ativos - 1) % 8) + 1, voltas: Math.floor(ativos / 8), semanas, totalAno: ano.reduce((s, d) => s + d.total, 0) }
}
