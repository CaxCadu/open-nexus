# open-nexus: instruções para agentes

Vale para Codex e qualquer outro agente de IA que trabalhe neste repositório.

## Obrigatório: avise sobre as fases

O projeto segue as fases de [docs/PLANO.md](docs/PLANO.md). A situação está em [docs/fases.json](docs/fases.json).

- Na primeira resposta de cada sessão, antes de qualquer trabalho, mostre à pessoa a fase atual, o que falta para a porta dela e as fases restantes até a final. Para obter o texto, rode `node scripts/aviso-fases.js`.
- Se o pedido for de uma fase futura, avise e só siga com autorização do dono.
- Nunca marque uma fase como concluída por conta própria. Quem aceita é o dono.

## Regras de trabalho

Leia também o [CLAUDE.md](CLAUDE.md), que vale para todos os agentes, e o [docs/ROTEIRO.md](docs/ROTEIRO.md), que define branches, versões, CHANGELOG, PR e publicação.
