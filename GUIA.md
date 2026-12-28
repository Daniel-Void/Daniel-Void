# Monte o seu perfil animado

Este é o gerador do [meu perfil](https://github.com/Daniel-Void). Aqui eu mostro como montar o seu, com os seus textos, os seus links e as suas artes.

A página inteira é feita de imagens SVG animadas. O GitHub não aceita script nem fonte própria no README, então o gerador transforma cada letra em desenho e corta a página em fatias. Cada fatia pode ter um link, e elas se encaixam sem emenda.

**Você vai precisar de:** uma conta no GitHub, [Node.js](https://nodejs.org) 20 ou mais novo e [Git](https://git-scm.com). Não tem `npm install`: o projeto não usa nenhuma dependência.

## 1. Crie o repositório do perfil

O GitHub mostra no seu perfil o README de um repositório especial: o que tem **exatamente o seu nome de usuário**. Se você é `ana`, o repositório é `ana/ana`.

Crie em [github.com/new](https://github.com/new), marque como **Public** e deixe vazio, sem README.

Já tem esse repositório? Guarde uma cópia do seu README atual, porque o gerador escreve outro no lugar.

## 2. Baixe e prepare a sua cópia

Na [página do repositório](https://github.com/Daniel-Void/Daniel-Void), clique em **Code**, depois em **Download ZIP**, e extraia. Abra o terminal dentro da pasta e rode:

```bash
node scripts/comecar.mjs seu-usuario "Seu Nome"
```

Esse comando apaga o que é meu (textos, artes e imagens) e coloca um modelo no lugar. Para ver como está ficando:

```bash
node scripts/gerar-perfil.mjs previa
```

Abra o arquivo `previa.html` no navegador. Os números dele são de exemplo. Estreite a janela para ver a versão de celular.

## 3. Troque os textos

Tudo que aparece na página está no `conteudo.json`. Edite, salve e rode a prévia de novo.

| Campo | O que é |
| --- | --- |
| `usuario` | seu nome de usuário no GitHub, usado para buscar as contribuições |
| `nome` | o nome grande do topo |
| `links` | até 2 botões logo abaixo do nome |
| `bio` | uma frase de título e quantos parágrafos quiser |
| `roda` | título e legenda da roda |
| `widgets` | a lista `mostrar` liga e desliga cada um: `mapa`, `sequencia`, `semana` e `ultima` |
| `projetos` | quantos quiser, cada um com nome, link e texto |
| `ferramentas` | os ícones e um texto para o que não tem ícone |
| `final` | as 3 frases que fecham a página |

Dicas:

- Se o texto for grande, a fatia cresce sozinha. Se o título for grande, a letra diminui, então prefira títulos curtos.
- Emoji não aparece, porque as letras são desenhadas uma a uma.
- Se der erro, leia a mensagem: ela diz o que arrumar. Quase sempre é uma vírgula sobrando ou faltando.

Falta um ícone? Procure o nome em [simpleicons.org](https://simpleicons.org) e rode, por exemplo:

```bash
node scripts/adicionar-icone.mjs docker
```

Depois coloque `["docker", "Docker"]` na lista `icones`.

## 4. Coloque as suas artes

Essa parte é opcional: sem arte, o perfil funciona só com texto, roda e widgets.

Use imagens **suas** ou que você tenha permissão para usar. As minhas não estão liberadas, e o motivo está em [artes/LEIA.md](https://github.com/Daniel-Void/Daniel-Void/blob/main/artes/LEIA.md).

```bash
node scripts/preparar-arte.mjs bio minha-imagem.png
```

O comando transforma o PNG em desenho vetorial de três tons e já liga a arte no `conteudo.json`. A primeira palavra é o lugar:

| Lugar | Que imagem usar |
| --- | --- |
| `banner` | deitada, 3 por 1, já com o seu nome nela |
| `bio` | em pé, sem transparência. Fundo escuro fica melhor |
| `roda` | quadrada, fundo transparente, com 8 raios iguais |
| `projetos` | uma figura com fundo transparente |
| `ferramentas` | pixel art. Passe vários PNGs para animar: `ferramentas q1.png q2.png q3.png` |
| `final` | uma figura em pé com fundo transparente |

Como o resultado tem só três tons, desenho a traço e imagem com bastante contraste funcionam melhor do que foto.

Não gostou do resultado? Mude os cortes de brilho. Números menores deixam a arte mais clara, e maiores deixam mais escura:

```bash
node scripts/preparar-arte.mjs bio minha-imagem.png --niveis 40,100,170
```

Para tirar uma arte, troque o nome dela por `null` no `conteudo.json`.

## 5. Publique

```bash
git init -b main
git add .
git commit -m "Meu perfil animado"
git remote add origin https://github.com/seu-usuario/seu-usuario.git
git push -u origin main
```

No primeiro push, a Action **Montar o perfil** busca as suas contribuições e cria a branch `painel`. Enquanto ela não termina, a roda e os widgets aparecem quebrados. Acompanhe na aba **Actions** e depois recarregue o perfil.

## 6. Daqui para a frente

Você não precisa rodar mais nada. A roda e os widgets se atualizam uma vez por dia, e para mudar um texto basta editar o `conteudo.json` no próprio site do GitHub: a Action refaz as imagens.

- **O perfil ainda mostra a versão antiga:** o GitHub guarda as imagens por alguns minutos. Espere e recarregue.
- **Os números pararam de atualizar:** o GitHub desliga tarefas agendadas depois de 60 dias sem movimento no repositório. Abra a aba **Actions** e ligue de novo.
- **Faltam contribuições:** as de repositórios privados só entram se você ligar **Private contributions** nas configurações de contribuição do seu perfil.
- **Outro horário:** mude a linha `cron` em `.github/workflows/roda.yml`. O horário é em UTC.

## Para mexer no código

| Arquivo | O que faz |
| --- | --- |
| `scripts/gerar-perfil.mjs` | desenha as fatias e escreve o README. As posições e alturas estão no começo |
| `scripts/desenho.mjs` | letras, tinta, bordas e animações. As cores estão em `COR` |
| `scripts/widgets.mjs` | mapa, sequência, semana e último projeto |
| `scripts/contribuicoes.mjs` | busca e resume as contribuições |
| `scripts/tracar.mjs` | transforma PNG em desenho vetorial |

O jeito mais rápido de deixar com a sua cara é trocar as cores em `COR` e rodar a prévia.

Quem pede menos movimento no sistema vê tudo parado, já no estado final. Se criar uma animação nova, mantenha isso.

## Licença

O código está sob a [licença MIT](LICENSE): use, mude e publique à vontade. As artes do meu perfil ficam de fora, como expliquei no passo 4.
