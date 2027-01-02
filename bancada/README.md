# Bancada da Fase 1

Mede voz, leitura de tela e clique antes de existir aplicação. Os números vêm de [`resultados/`](resultados/).

## Como rodar

```
npm ci
npm run bancada:preparar          # modelo escolhido e gravações; "-- --todos" baixa cerca de 3 GB
npm run bancada:voz               # modelo escolhido; "-- --modelo todos" compara. Feche outros programas antes
npm run bancada:tela              # só leitura de tela, no Windows
npm run bancada:tela -- --clicar  # o mouse se move sozinho, só na janela de teste
```

## Voz, no Windows

Máquina: Intel i5-1035G1, 4 núcleos, 12 GB, sem placa de vídeo dedicada. Tudo local, com 4 threads.

| Modelo | Palavra → texto (mediana) | p95 | Comandos certos | Erro em voz humana | Uso comercial |
|---|---|---|---|---|---|
| fastconformer-pt | **162 ms** | 447 ms | 19 de 20 | 5,7% | **Não** (CC BY-NC 4.0) |
| parakeet-v3 | 536 ms | 1798 ms | 19 de 20 | **3,0%** | Sim (CC BY 4.0) |
| nemotron-320ms | 591 ms | 981 ms | 20 de 20 | 5,8% | Sim (OpenMDW 1.1) |
| nemotron-560ms | 710 ms | 1122 ms | 20 de 20 | 5,0% | Sim (OpenMDW 1.1) |
| nemotron-160ms | 1769 ms | 3025 ms | 20 de 20 | 6,0% | Sim (OpenMDW 1.1) |

A meta do plano é 300 ms. Só o fastconformer-pt chega nela nesta máquina.

**Escolha do dono: fastconformer-pt.** O open-nexus não será vendido, e a licença desse modelo só permite uso não comercial. O código do projeto é MIT, mas quem quiser uso comercial precisa trocar o modelo; o nemotron-320ms é a alternativa medida. O modelo não vai no repositório.

- **nemotron-160ms e parakeet-v3** não acompanham comandos em tempo real aqui: gastam 1,5 s e 1,4 s por segundo de áudio.
- **fastconformer-pt e parakeet-v3** não têm texto parcial próprio. A bancada relê a frase inteira a cada 300 ms. No fastconformer-pt, reler custa 75 ms com 1 s de fala, 255 ms com 6 s e 604 ms com 12 s. Acima de uns 6 s, a fala precisa ser dividida.

### Como ler estes números

- **Atraso:** medido em 20 comandos com a voz sintética do Windows, que informa quando cada palavra começa. O fim de uma palavra é o início da seguinte. Frases com erro não entram na conta.
- **Precisão:** medida em 30 gravações de pessoas lendo frases (FLEURS, CC BY 4.0), 634 palavras. É uma amostra pequena: diferenças de cerca de 1 ponto não decidem nada.
- **Ainda não medido:** comandos ditos por pessoas, microfone real, ruído e sotaques.
- **Silêncio antes da fala:** sem ele, o Nemotron perde a primeira palavra, como "para". O app precisa manter o microfone aberto antes da fala.

## Tela, clique e parada, no Windows

UI Automation e SendInput chamados direto do TypeScript, sem programa auxiliar.

| Medida | Mediana | p95 |
|---|---|---|
| Ler a janela de teste (19 elementos) | 82 ms | 119 ms |
| Ler a janela em uso (235 elementos) | 124 ms | 156 ms |
| Clicar até o botão reagir | 17 ms | 19 ms |
| Apertar Esc até ser percebido | 15 ms | 16 ms |

Os 60 cliques acertaram o botão pedido. Antes de cada um, o programa confere se a janela esperada está no ponto; se não estiver, não clica. O Esc foi simulado e é percebido em uma thread separada. A meta de parada é 50 ms.

Campos de senha são ignorados, e a medição falha se algum for lido.

## Falta para fechar a fase

- Tudo no macOS, em um Mac ([#3](https://github.com/CaxCadu/open-nexus/issues/3)).
- Comandos ditos por pessoas no microfone.
- O dono fixar as metas.
