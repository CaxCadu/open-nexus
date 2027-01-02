# open-nexus

Antes de qualquer mudança, leia [docs/ROTEIRO.md](docs/ROTEIRO.md). Ele define branches, versões, CHANGELOG, PR e publicação. Este arquivo só resume o que mais importa para o assistente.

## Obrigatório: avise sobre as fases

O projeto segue as fases de [docs/PLANO.md](docs/PLANO.md). A situação está em [docs/fases.json](docs/fases.json).

- Mesmo que a primeira mensagem seja apenas uma saudação ou uma pergunta curta, rode `node scripts/aviso-fases.js` como primeira ação. Inclua na primeira resposta visível a fase atual, o que falta para a porta dela e as fases restantes até a final, antes de responder ao pedido.
- Se o pedido for de uma fase futura, avise e só siga com autorização do dono.
- Nunca marque uma fase como concluída por conta própria. Quem aceita é o dono.

## Sempre

- Trabalhe em uma branch criada da `main` atualizada (`feat/`, `fix/`, `refactor/`, `docs/`, `test/`, `chore/`). Nunca envie direto para a `main`.
- Toda mudança leva teste, versão nova e entrada no `CHANGELOG.md` com a linha **Fora do app**.
- Suba a versão com `npm version <X.Y.Z> --no-git-tag-version`, que atualiza `package.json` e `package-lock.json` sem criar tag.
- Rode `npm run checar` antes de dizer que terminou, e mostre o resultado se falhar.
- O repositório é público: nada de segredo ou dado real de cliente, nem em teste, log ou comentário.
- Não desligue um teste para passar. Se ele está errado, diga isso no PR.

## Só quando pedido

- Commit, push, abrir PR e merge.

## Nunca: são decisões do dono

- Criar tag de versão.
- Criar, trocar ou ler segredo.
- Ligar ação com efeito externo ou fazer envio real. Esse tipo de ação nasce desligada.
