# Roteiro de atualização do open-nexus

Como uma mudança sai do computador de alguém e chega ao uso neste projeto. O que será construído, e em que ordem, está no [PLANO.md](PLANO.md).

## Este projeto

| Item | Valor no projeto |
|---|---|
| Dono | Carlos Andrade (`CaxCadu` no GitHub) |
| Repositório | Público: tudo o que é enviado pode ser lido por qualquer pessoa |
| Rodar na máquina | Node 26, `npm ci`, `npm run app:preparar` (baixa o modelo de voz) e `npm start`. Para medir sem microfone: `npm run app:ensaio -- --segundos=60`. A bancada está em [`bancada/`](../bancada/README.md) |
| Testar e construir | `npm run checar` (testes e construção) e `npm run segredos` (precisa do Docker aberto) |
| Onde a versão aparece | `package.json`, `package-lock.json` e o topo do `CHANGELOG.md`; `tests/versao.test.js` confere |
| Homologação | A definir |
| Produção | A definir |
| Forma de merge | Squash |
| Ações que nascem desligadas | Nenhuma ainda |
| Backup dos dados | Não se aplica: ainda não há dados |

Quem criar a primeira aplicação, ambiente, banco ou ação com efeito externo preenche a linha correspondente no mesmo PR.

## A ideia em cinco frases

1. A `main` é a única branch permanente e sempre passa nos testes.
2. Toda mudança entra por branch e pull request (PR), com versão e histórico.
3. Uma checagem automática roda em cada PR, e quem aceita é o dono do projeto.
4. Nada vai para uso sem antes ser conferido em homologação.
5. O que é arriscado ou não se desfaz nasce desligado e é ligado aos poucos.

## Fases do projeto

O projeto avança pelas fases do [PLANO.md](PLANO.md), e a situação fica em [fases.json](fases.json). Uma fase só começa quando a porta da anterior foi cumprida e o dono aceitou. Só o dono decide mudar de fase ou adiantar trabalho de uma fase futura.

## Quem faz o quê

| Papel | O que faz |
|---|---|
| **Autor** (pessoa ou assistente de IA) | Branch, código, testes, versão, CHANGELOG, PR e validação |
| **Dono** | Revisa, aceita o PR, decide a mudança de fase, cria a tag, cuida de segredos e liga o que é arriscado |

Uma pessoa pode ter os dois papéis. Os passos continuam os mesmos.

## O caminho de uma mudança

| Passo | O que acontece | Quem |
|---|---|---|
| 1 | Cria a branch a partir da `main` atualizada | Autor |
| 2 | Faz a mudança, com teste | Autor |
| 3 | Sobe a versão (`npm version X.Y.Z --no-git-tag-version`) e escreve no CHANGELOG | Autor |
| 4 | Roda `npm run checar` e `npm run segredos` | Autor |
| 5 | Envia e abre o PR para a `main` | Autor |
| 6 | Revisa e aceita | Dono |
| 7 | Atualiza a homologação, confere e anota o resultado no PR | Autor |
| 8 | Cria a tag `vX.Y.Z` no commit conferido | Dono |
| 9 | Atualiza a produção a partir da tag | Dono |

Enquanto homologação e produção não existirem, os passos 7 e 9 não se aplicam: confira a `main` na própria máquina e anote isso no PR.

## Ambientes

| Ambiente | Para quê | De onde sai | Dados e efeitos |
|---|---|---|---|
| Desenvolvimento | Fazer a mudança | A branch | Dados inventados, nenhum efeito externo |
| Homologação | Conferir antes de usar | A `main` | O mais parecido possível com o real, sem efeito externo |
| Produção | Uso de verdade | Uma tag `vX.Y.Z` | Reais |

Se dois ambientes dividirem máquina ou banco, este roteiro precisa dizer isso e exigir backup antes de mudar os dados.

## Branches

Uma branch por assunto, curta, apagada depois do merge. PR pequeno é revisado rápido e é fácil de desfazer.

| Prefixo | Para quê | Versão que sobe |
|---|---|---|
| `feat/` | Funcionalidade nova | a do meio |
| `fix/` | Correção | a última |
| `refactor/` | Reorganizar sem mudar o comportamento | a última |
| `docs/` | Só documentação | a última |
| `test/` | Só testes | a última |
| `chore/` | Dependências, configuração, ferramentas | a última |

## Versões

A versão é `X.Y.Z`:

- **Z** sobe em correção, documentação, teste e ajuste interno.
- **Y** sobe quando muda o que o usuário vê ou o que o sistema faz sozinho; Z volta a zero.
- **X** vai a 1 quando o dono considerar o sistema em uso normal. Depois, só sobe quando algo que funcionava deixa de funcionar do mesmo jeito.

Regras:

- Cada PR tem a sua versão. Se outro entrar antes com o mesmo número, suba o seu.
- O número é o mesmo em todos os lugares onde aparece, e um teste confere isso.
- Um arquivo que o sistema lê em execução (regras, textos, configuração) conta como mudança de comportamento, mesmo que pareça documentação.

## Regras que não se negociam

1. Nunca envie direto para a `main`.
2. Só o dono cria tag de versão.
3. Segredo nunca vai para o repositório, nem em teste, log ou comentário. Exemplo de configuração leva valor falso.
4. Dado real de cliente também não vai para o repositório.
5. Não desligue um teste para o PR passar. Se o teste está errado, diga isso no PR.
6. Ação com efeito externo (escrever em outro sistema, enviar mensagem, mexer em dinheiro) nasce desligada.

## CHANGELOG

Uma entrada por PR, a mais nova no topo:

```markdown
## vX.Y.Z — dd/mm/aaaa

- **área:** o que mudou, escrito para quem usa.
- **Fora do app:** o que precisa ser feito fora do código. Se nada, "nada nesta versão".
```

A linha **Fora do app** é obrigatória. É por ela que o dono sabe se precisa agir antes do merge.

## Commit e PR

Commit: `tipo(escopo): descrição (vX.Y.Z)`, com os mesmos tipos das branches. O título do PR segue o mesmo formato, porque no squash ele vira o commit da `main`.

Todo PR responde a cinco perguntas, que já vêm no modelo:

1. O que muda para quem usa?
2. Como testar em homologação?
3. O que precisa ser feito fora do app, e antes ou depois do merge?
4. Qual o risco e como desfazer?
5. A que fase do plano ele pertence?

## Checagem automática

Quatro verificações em todo PR, sem publicar nada (`.github/workflows/checagem.yml`):

| Verificação | O que pega |
|---|---|
| Segredos | Senha, token ou chave dentro do código |
| Testes | Comportamento quebrado e versões diferentes |
| Construção | Erro de tipos, de dependências ou de montagem |
| Sistemas | O que só quebra no Windows ou no macOS |

Se falhar, corrija na mesma branch e envie de novo. Se um segredo já foi enviado, apagar não basta: ele precisa ser trocado.

## Merge

O autor não aceita o próprio PR por conta própria. Com a checagem verde, o dono aceita por **squash** e a branch é apagada. Cada PR vira um commit na `main`, e para desfazer usa-se `git revert <sha>`.

## Homologação

Depois do merge, atualize a partir da `main` e confira:

- O sistema abre.
- A mudança funciona.
- O que está em volta continua funcionando.

Anote o resultado no PR. É o que o dono consulta antes de criar a tag.

## Se quebrou

1. Se há efeito externo, desligue ou pause primeiro.
2. Avise o dono e diga o que viu.
3. Desfaça por um novo PR com o revert, que também sobe a versão e entra no CHANGELOG.
4. Com pressa, o dono volta a produção para a tag anterior.

## Mudanças nos dados

- Só acrescente. O código antigo precisa continuar funcionando com o banco novo.
- Renomear ou apagar é em duas versões: primeiro deixa de usar, depois remove.
- Não edite uma migração que já foi aplicada; crie outra.
- Faça backup antes. Voltar a versão do código não desfaz mudança nos dados.

## Fora do código

Variável, segredo, permissão, tabela, fila ou login novo:

- O que é código entra no mesmo PR, incluindo o arquivo de exemplo de configuração (`.env.example`).
- O que é manual vai na linha **Fora do app**.
- Se precisa existir antes, o PR só é aceito depois de o dono confirmar.

## Ligar o que é arriscado

- Uma ação de cada vez.
- Antes, testada sem efeito (imitação ou só leitura).
- O primeiro caso real é conferido no sistema de destino.
- Resultado incerto nunca é repetido automaticamente.

## Com assistente de IA

- O [`CLAUDE.md`](../CLAUDE.md), na raiz, aponta para este roteiro. O [`AGENTS.md`](../AGENTS.md) faz o mesmo para os demais agentes.
- Todo agente avisa em que fase o projeto está antes de começar. No Claude Code, um gancho em `.claude/settings.json` coloca esse aviso no contexto.
- Commit, push, PR e merge só quando pedidos.
- O [`.claude/settings.json`](../.claude/settings.json) faz o Claude Code pedir confirmação nesses quatro e bloqueia tag, release, push para a `main`, segredos e leitura de `.env`. Ele reconhece o texto do comando, então é uma trava contra descuido e não substitui a proteção da `main` no GitHub.
- Tag, segredo, chave de ação arriscada e envio real são decisões do dono.
