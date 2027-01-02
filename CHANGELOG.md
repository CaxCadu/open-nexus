# Histórico de versões

Uma entrada por PR, a mais nova no topo. O formato está em [docs/ROTEIRO.md](docs/ROTEIRO.md#changelog).

## v0.0.4 — 02/01/2027

- **bancada:** adiciona leitura de tela, clique e parada no macOS com AXUIElement e CGEvent, além da janela de teste nativa em Swift/AppKit.
- **voz:** documenta a cópia dos comandos gerados no Windows para a medição local no Mac.
- **checagem:** adiciona o comando `bancada:tela:macos` e mantém o campo de senha fora dos retratos.
- **assistente:** explicita que o aviso de fases também vale para uma saudação na primeira mensagem.
- **Fora do app:** permitir Acessibilidade no Mac, copiar os áudios do Windows, executar as medições, registrar os resultados e obter o aceite do dono para as metas da Fase 1.

## v0.0.3 — 01/01/2027

- **projeto:** começa a Fase 1. A bancada mede voz em português, leitura de tela, clique e parada no Windows; os resultados estão em `bancada/README.md`.
- **voz:** modelo local escolhido, com licença só para uso não comercial.
- **checagem:** os testes e a construção também rodam no Windows e no macOS.
- **Fora do app:** depois do merge, no GitHub: exigir também as verificações "Sistemas (windows-latest)" e "Sistemas (macos-latest)" na `main`.

## v0.0.2 — 01/01/2027

- **projeto:** plano em fases em `docs/PLANO.md`, da Fase 0 à versão final, com a situação em `docs/fases.json`.
- **assistente:** todo agente deve avisar a fase atual e as restantes antes de trabalhar. A regra está em `AGENTS.md` e `CLAUDE.md`, e o Claude Code recebe o aviso ao abrir a sessão.
- **Fora do app:** nada nesta versão.

## v0.0.1 — 01/01/2027

- **projeto:** roteiro de atualização, instruções para o assistente, modelo de PR, checagem automática e teste de versão única.
- **assistente:** permissões do Claude Code em `.claude/settings.json`: pede confirmação para commit, push, PR e merge, e bloqueia tag, release, push para a `main`, segredos e leitura de `.env`.
- **Fora do app:** depois do merge, no GitHub: proteger a `main` exigindo as três verificações, deixar só o squash e apagar a branch automaticamente.
