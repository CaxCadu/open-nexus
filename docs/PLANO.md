# open-nexus: plano do projeto em fases

> **Fonte oficial do plano.** A fase atual e o estado de cada uma ficam em [`fases.json`](fases.json); para ver, rode `node scripts/aviso-fases.js`. Como uma mudança é feita está no [`ROTEIRO.md`](ROTEIRO.md).

## Contexto

O open-nexus será um mini app para Windows e macOS que controla o computador por voz ao vivo, no estilo do Skydive da OpenAI. Ele escuta, vê a tela e age **enquanto a pessoa fala**, sem esperar o fim da frase.

**Decisões do dono**
- Construir do zero, em **TypeScript**, usando bibliotecas abertas nas partes de sistema.
- **Uso não comercial.** O open-nexus não será vendido.
- **Tudo local, na máquina da pessoa.** Sem servidor próprio, sem AWS e sem conta do open-nexus. Configurações e histórico ficam no computador.
- Voz processada no computador por padrão. Voz na nuvem entra depois, como opção.
- Conectar por Claude Code, Codex, plano ChatGPT ou chave de API (OpenAI, Anthropic, OpenRouter).
- Todo agente que ler o repositório avisa em que fase o projeto está e o que falta até a final.

**O que "local" não cobre:** a IA escolhida (Claude, ChatGPT, OpenRouter) roda no provedor dela, então a via rápida e a profunda precisam de internet. Voz, leitura da tela, reflexos e parada funcionam sem internet.

**Avanço:** cada fase começa só quando o dono aceitar a anterior.

## Como tudo fica sincronizado

Quatro partes rodam ao mesmo tempo e trocam eventos com o mesmo relógio. Nenhuma espera a outra terminar.

| Parte | O que faz sem parar |
|---|---|
| **Ouvido** | Microfone → detecção de fala → texto parcial, separando o que já está estável do que ainda pode mudar |
| **Olho** | Mantém pronto um retrato da tela: elementos (botões, campos, janelas) via acessibilidade do sistema e imagem só quando algo muda. Cada retrato tem um número |
| **Cérebro** | Decide a partir da fala parcial e do último retrato |
| **Mão** | Fila única de mouse e teclado, cancelável a qualquer momento |

### Três velocidades de decisão

| Via | Exemplo | Quem decide |
|---|---|---|
| **Reflexo** | "para", "desce", "clica em Salvar", "abre o Chrome" | Regras locais, sem IA |
| **Rápida** | "responde que eu chego às três" | Modelo rápido, com resposta em fluxo; cada ação roda assim que chega completa |
| **Profunda** | "organiza essas planilhas por mês" | Claude Code, Codex ou modelo maior, em segundo plano, sem travar a voz |

### Regras de sincronia

1. **Preparar cedo, agir no estável.** A fala parcial já localiza o alvo e adianta o pedido ao modelo. A ação só sai quando o trecho está estável.
2. **Só o reversível é antecipado.** Rolar, focar e abrir podem sair no meio da frase. Enviar, apagar, comprar e publicar esperam o fim da frase e uma confirmação.
3. **Toda ação sabe de onde veio.** Ela carrega o trecho de fala e o número do retrato. Antes de executar, a Mão confere se o alvo ainda está lá; se mudou, procura de novo ou desiste.
4. **Correção vence.** "Não, o outro" cancela o que está na fila e reaproveita o contexto.
5. **Parar é local.** `Esc` duas vezes, mexer o mouse ou dizer "para" funciona sem internet e sem IA.
6. **Resultado incerto não se repete sozinho.**

### Metas de velocidade

São metas deste projeto, ainda não medidas. A Fase 1 mede, e o dono confirma ou ajusta os números.

| Medida | Meta (mediana) |
|---|---|
| Parar por tecla ou mouse | até 50 ms |
| Palavra dita → texto parcial | até 300 ms |
| Comando reconhecido → ação, via reflexo | até 150 ms |
| Trecho estável → primeira ação, via rápida | até 1,2 s |

A via profunda não tem meta de instantâneo: mostra progresso e aceita correção por voz.

## Conexões

Todas implementam o mesmo contrato `Cerebro`: receber contexto, devolver ações em fluxo, aceitar correção, cancelar e declarar o que suportam (imagem, ferramentas, via rápida ou profunda).

| Conexão | Como liga | Papel |
|---|---|---|
| **Anthropic (chave)** | API de mensagens com `computer_toolset_20260801` | Rápida e profunda |
| **OpenAI (chave)** | Responses API; depois `gpt-realtime-2.1` para voz na nuvem | Rápida e profunda |
| **OpenRouter (chave)** | API compatível; a voz em tempo real dele está em alfa | Rápida e profunda |
| **Plano ChatGPT** | Login oficial da OpenAI para apps abertos e locais, via Responses API | Rápida e profunda, conforme os limites do plano |
| **Codex** | `codex app-server`, que tem login ChatGPT, correção no meio (`turn/steer`) e interrupção | Profunda |
| **Claude Code** | O programa oficial já instalado e logado pelo próprio usuário; o open-nexus oferece suas ferramentas por MCP | Profunda |

**Limites que o plano respeita**
- A Anthropic não permite que um app de terceiros ofereça login do Claude.ai nem guarde essa credencial. Por isso o open-nexus só inicia o Claude Code original. Antes de publicar a Fase 5, o dono confirma esse uso nos termos ou com a Anthropic.
- As fontes consultadas dizem que o Skydive não tem API pública, então o open-nexus não se conecta a ele.
- Quem conectar só Claude Code ou Codex terá reflexos rápidos, mas pedidos que exigem IA serão mais lentos. O app avisa isso na conexão.

## Tecnologia

- **Electron com TypeScript** na interface e no núcleo. Cada parte pesada (voz, tela, entrada) roda em processo próprio, para uma não atrasar a outra.
- **Acesso ao sistema:** UI Automation e SendInput no Windows; AXUIElement e CGEvent no macOS, por bibliotecas chamadas do TypeScript. Se a Fase 1 mostrar que alguma não atinge a meta, entra um auxiliar nativo pequeno só para aquela parte, com aceite do dono.
- **Voz local:** `sherpa-onnx` com o modelo `stt_pt_fastconformer_hybrid_large_pc`, escolhido pelo dono na Fase 1. A licença dele só permite uso não comercial. Comparação e tempos em [`bancada/README.md`](../bancada/README.md).
- **Chaves:** só cifradas pelo cofre do sistema, com o armazenamento seguro do Electron. Nunca em texto aberto ou log.
- **Preparar a máquina:** Node 26. Para a parte de macOS é preciso um Mac para testes reais.

```
app/            interface (barra flutuante, conexões, permissões)
nucleo/         ouvido, olho, cerebro, mao, sincronia
  plataforma/   windows e macos atrás do mesmo contrato
conexoes/       um adaptador por provedor (a partir da Fase 4)
bancada/        gravações, telas simuladas e medição de tempo
docs/           PLANO.md, fases.json, ROTEIRO.md
```

## Fases

Cada fase tem uma **porta**: só se passa com o critério cumprido nos sistemas indicados e o aceite do dono.

| Fase | Entrega | Porta para avançar |
|---|---|---|
| **0. Plano e aviso** | Plano publicado no repositório e aviso obrigatório aos agentes | Testes passam; sessão nova do Claude Code e do Codex abre com o aviso |
| **1. Provas de velocidade** | Bancada; comparação de voz em pt-BR; leitura de tela e clique em Windows e macOS, sem interface | Relatório com tempos reais; dono escolhe o modelo de voz e fixa as metas |
| **2. Base do app** | App Electron, barra flutuante, permissões, ouvido e olho ao vivo. **Só observa, não age** | Mostra a fala parcial e o elemento citado nos dois sistemas; 1 hora sem travar |
| **3. Mão e reflexos** | Fila de ações, parada imediata, comandos locais. Controle nasce desligado | Meta de reflexo e de parada atingida; nenhuma ação após a parada nos testes |
| **4. Via rápida** | Contrato `Cerebro`, chaves Anthropic, OpenAI e OpenRouter, decisão durante a fala, confirmações | Conjunto de tarefas passa com cada provedor; correção no meio funciona |
| **5. Assinaturas e via profunda** | Codex, plano ChatGPT, Claude Code; tarefas longas em segundo plano | Tarefa longa roda, aceita correção e cancela com cada conexão; termos conferidos |
| **6. Segurança e uso real** | Apps bloqueados, limite de gasto, histórico local, defesa contra instruções escritas na tela, voz na nuvem opcional | Testes de ataque passam; dono usa por uma semana sem ação indevida |
| **7. Versão final** | Instaladores assinados para Windows e macOS, atualização, primeiro uso guiado, documentação | Instala em máquina limpa nos dois sistemas; dono cria a tag |

Cada fase é dividida em PRs pequenos, com versão e CHANGELOG, conforme o `docs/ROTEIRO.md`.

### Segurança que vale desde a Fase 3

- Controle do computador e cada ação com efeito externo nascem desligados; só o dono liga.
- Texto lido na tela é dado, nunca ordem. Ordem só vem da voz ou do teclado do usuário.
- Campos de senha não são lidos nem enviados.
- Indicador visível sempre que estiver ouvindo, vendo ou agindo.
- Áudio e imagens não são gravados por padrão. A imagem da tela só sai para o provedor escolhido, e o app informa isso ao conectar.

## Aviso obrigatório aos agentes

**Regra para os agentes:** na primeira resposta, antes de qualquer trabalho, mostrar a fase atual, o que falta para a porta e as fases restantes até a 7. Se o pedido for de uma fase futura, avisar e só seguir com autorização do dono. Nunca marcar uma fase como concluída por conta própria.

A regra está em [`AGENTS.md`](../AGENTS.md) e [`CLAUDE.md`](../CLAUDE.md). No Claude Code, um gancho coloca o aviso no contexto ao abrir a sessão. Nos demais, depende de o agente ler `AGENTS.md`. `tests/fases.test.js` confere que o plano, a situação e a regra continuam de acordo.

**Mudar de fase:** em um PR, com o aceite do dono, marque a atual como `concluida` e a seguinte como `atual` em `fases.json`.

## Como cada fase é verificada

- A bancada repete gravações de voz contra telas simuladas e mede cada etapa: fala, parcial, decisão, ação. São relatados mediana e p95.
- Testes de sincronia: tela muda antes do clique, correção no meio, parada durante digitação, conexão lenta ou caída.
- Checagem automática passa a construir e testar em Windows e macOS a partir do primeiro código. Microfone, permissões e controle real são conferidos à mão nos dois sistemas.

## Riscos principais

| Risco | Resposta |
|---|---|
| Voz local em pt-BR lenta ou imprecisa | Medir na Fase 1; se falhar, o dono decide antecipar a voz na nuvem |
| Acesso ao sistema lento pelo TypeScript | Medir na Fase 1; auxiliar nativo só onde faltar |
| App sem boa acessibilidade | Usar a imagem da tela e o modelo para achar o alvo |
| Agir cedo demais na frase | Só o reversível é antecipado; correção cancela a fila |
| Mudança de termos ou API dos provedores | Adaptadores isolados; chave de API como alternativa |

## Fontes

- [Skydive: funcionamento e limites](https://www.developersdigest.tech/blog/openai-skydive-realtime-computer-use-developer-guide-2026) (terceiros)
- [Codex app-server](https://learn.chatgpt.com/docs/app-server.md) e [plano ChatGPT em apps abertos](https://developers.openai.com/siwc/token-sharing-open-source)
- [Regras do Claude Code](https://code.claude.com/docs/en/legal-and-compliance) e [controle de computador na API da Anthropic](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool.md)
- [gpt-realtime-2.1](https://developers.openai.com/api/docs/models/gpt-realtime-2.1) e [OpenRouter em tempo real](https://openrouter.ai/docs/guides/overview/multimodal/realtime.md)
- [Opensky](https://github.com/saadkamal/opensky), referência aberta sob licença MIT
