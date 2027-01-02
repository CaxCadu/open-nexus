// Mede no macOS: ler a janela, achar o botão pelo nome, clicar e perceber o Esc.
// Uso: node bancada/tela/medir-macos.ts --clicar
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, machine, release, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { percentil } from '../comum/tempos.ts';
import { apertarEsc, clicar, janelaDaFrente, liberarJanela, moverMouse, Olho, posicaoDoMouse, type Elemento, type Janela } from './macos.ts';

if (process.platform !== 'darwin') throw new Error('a bancada macOS só roda no macOS');

const { values: op } = parseArgs({ options: { clicar: { type: 'boolean', default: false }, vezes: { type: 'string', default: '60' } } });
const vezes = Number(op.vezes);
if (!Number.isSafeInteger(vezes) || vezes < 1) throw new Error('--vezes exige um inteiro positivo');
const olho = new Olho();
const resumo = (v: number[]) => ({ mediana: Number(percentil(v, 50).toFixed(1)), p95: Number(percentil(v, 95).toFixed(1)) });

function cronometrar<T>(tempos: number[], acao: () => T): T {
  const inicio = performance.now();
  const valor = acao();
  tempos.push(performance.now() - inicio);
  return valor;
}

function caminhoHelper(): string {
  return fileURLToPath(new URL('janela-de-teste-macos.swift', import.meta.url));
}

function compilarHelper(pasta: string): string {
  const binario = join(pasta, 'janela-de-teste-macos');
  const compilacao = spawnSync('swiftc', ['-O', caminhoHelper(), '-o', binario], { stdio: 'inherit' });
  if (compilacao.error) throw compilacao.error;
  if (compilacao.status !== 0) throw new Error(`swiftc terminou com código ${compilacao.status}`);
  return binario;
}

async function iniciarHelper(binario: string): Promise<{ processo: ReturnType<typeof spawn>; proxima: () => Promise<string> }> {
  const processo = spawn(binario, [], { stdio: ['ignore', 'pipe', 'inherit'] });
  const linhas = (await import('node:readline')).createInterface({ input: processo.stdout })[Symbol.asyncIterator]();
  const proxima = async (): Promise<string> => {
    const limite = AbortSignal.timeout(15000);
    const estouro = new Promise<never>((_, recusar) => limite.addEventListener('abort', () => recusar(new Error('a janela de teste não respondeu'))));
    const linha = await Promise.race([linhas.next(), estouro]);
    if (linha.done) throw new Error('a janela de teste fechou');
    return linha.value;
  };
  return { processo, proxima };
}

function validarBotoes(elementos: Elemento[]): Elemento[] {
  const botoes = elementos.filter((e) => e.tipo === 'AXButton' && e.altura >= 40);
  if (botoes.length !== 12) throw new Error(`esperados 12 botões, lidos ${botoes.length}`);
  if (elementos.some((e) => e.nome === 'Campo secreto' || e.tipo === 'AXTextField')) throw new Error('o campo de senha foi lido');
  return botoes;
}

const emUso = janelaDaFrente();
if (!emUso) throw new Error('Abra uma janela de teste sem dados pessoais antes de rodar a bancada.');
const leituraReal: number[] = [];
let elementosReais = 0;
try {
  for (let i = 0; i < 20; i++) elementosReais = cronometrar(leituraReal, () => olho.retrato(emUso)).length;
} finally {
  liberarJanela(emUso);
}

const pasta = mkdtempSync(join(tmpdir(), 'open-nexus-macos-'));
let processo: ReturnType<typeof spawn> | undefined;
let janela: Janela | null = null;
try {
  const iniciado = await iniciarHelper(compilarHelper(pasta));
  processo = iniciado.processo;
  const identificador = await iniciado.proxima();
  if (!processo.pid || identificador !== `aberta ${processo.pid}`) throw new Error('protocolo de abertura inválido');

  for (let tentativa = 0; tentativa < 30 && !janela; tentativa++) {
    const atual = janelaDaFrente();
    if (atual?.pid === processo.pid && atual.titulo === 'open-nexus: janela de teste') janela = atual;
    else if (atual) liberarJanela(atual);
    if (!janela) await new Promise((seguir) => setTimeout(seguir, 100));
  }
  if (!janela) throw new Error('a janela de teste não ficou em foco');

  const leitura: number[] = [];
  const reacao: number[] = [];
  const parada: number[] = [];
  let elementos = olho.retrato(janela);
  for (let i = 0; i < 20; i++) elementos = cronometrar(leitura, () => olho.retrato(janela!));
  const botoes = validarBotoes(elementos);

  let certos = 0;
  let recusados = 0;
  if (op.clicar) {
    const antes = posicaoDoMouse();
    try {
      for (let i = 0; i < vezes; i++) {
        const alvo = botoes[(i * 5) % botoes.length]!;
        const inicio = performance.now();
        if (!clicar(Math.round(alvo.x + alvo.largura / 2), Math.round(alvo.y + alvo.altura / 2), janela)) {
          recusados++;
          throw new Error(`clique recusado após ${certos} acertos: janela de teste fora do foco ou do ponto`);
        }
        if ((await iniciado.proxima()) !== `clique ${alvo.nome}`) throw new Error('um botão diferente recebeu o clique');
        certos++;
        reacao.push(performance.now() - inicio);
      }
    } finally {
      moverMouse(antes.x, antes.y);
    }

    const vigia = new Worker(new URL('vigia-de-parada-macos.ts', import.meta.url));
    try {
      await once(vigia, 'message');
      for (let i = 0; i < vezes; i++) {
        const percebido = once(vigia, 'message', { signal: AbortSignal.timeout(2000) });
        const inicio = performance.timeOrigin + performance.now();
        const [enviado, mensagem] = await Promise.all([apertarEsc(janela), percebido]);
        if (!enviado) throw new Error('a janela de teste perdeu o foco');
        parada.push(mensagem[0] - inicio);
        await new Promise((seguir) => setTimeout(seguir, 30 + (i * 7) % 23));
      }
    } finally {
      await vigia.terminate();
    }
  }

  const resultado = {
    maquina: { cpu: cpus()[0]!.model.trim(), sistema: process.platform, arquitetura: machine(), versaoDarwin: release(), modelo: spawnSync('sysctl', ['-n', 'hw.model'], { encoding: 'utf8' }).stdout?.trim() },
    lerJanelaDeTesteMs: { elementos: elementos.length, ...resumo(leitura) },
    lerJanelaEmUsoMs: { elementos: elementosReais, ...resumo(leituraReal) },
    campoDeSenhaIgnorado: true,
    ...(op.clicar && { clique: { tentativas: vezes, certos, recusados, ateOBotaoReagirMs: resumo(reacao) }, escPercebidoMs: { tentativas: vezes, ...resumo(parada) } }),
  };
  const resultados = fileURLToPath(new URL('../resultados/', import.meta.url));
  mkdirSync(resultados, { recursive: true });
  writeFileSync(join(resultados, 'tela-darwin.json'), `${JSON.stringify(resultado, null, 2)}\n`);
  console.log(JSON.stringify(resultado, null, 2));
} finally {
  if (janela) liberarJanela(janela);
  processo?.kill();
  rmSync(pasta, { recursive: true, force: true });
}
