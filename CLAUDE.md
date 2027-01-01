# open-nexus

Antes de qualquer mudança, leia [docs/ROTEIRO.md](docs/ROTEIRO.md). Ele define branches, versões, CHANGELOG, PR e publicação. Este arquivo só resume o que mais importa para o assistente.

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
