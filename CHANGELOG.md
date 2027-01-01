# Histórico de versões

Uma entrada por PR, a mais nova no topo. O formato está em [docs/ROTEIRO.md](docs/ROTEIRO.md#changelog).

## v0.0.1 — 01/01/2027

- **projeto:** roteiro de atualização, instruções para o assistente, modelo de PR, checagem automática e teste de versão única.
- **assistente:** permissões do Claude Code em `.claude/settings.json`: pede confirmação para commit, push, PR e merge, e bloqueia tag, release, push para a `main`, segredos e leitura de `.env`.
- **Fora do app:** depois do merge, no GitHub: proteger a `main` exigindo as três verificações, deixar só o squash e apagar a branch automaticamente.
