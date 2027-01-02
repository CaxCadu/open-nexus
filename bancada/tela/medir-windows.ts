// Mede no Windows: ler a janela, achar o botão pelo nome, clicar e perceber o Esc.
// Uso: node bancada/tela/medir-windows.ts --clicar
// O mouse se move por alguns segundos, só dentro de uma janela de teste própria.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { percentil } from '../comum/tempos.ts';
import { OlhoDoWindows } from '../../nucleo/olho/windows.ts';
import { apertarEsc, clicar, janelaDaFrente, moverMouse, posicaoDoMouse } from './windows.ts';

const { values: op } = parseArgs({ options: { clicar: { type: 'boolean', default: false }, vezes: { type: 'string', default: '60' } } });
const vezes = Number(op.vezes);
const olho = new OlhoDoWindows();
const resumo = (v: number[]) => ({ mediana: Number(percentil(v, 50).toFixed(1)), p95: Number(percentil(v, 95).toFixed(1)) });

function cronometrar<T>(tempos: number[], acao: () => T): T {
  const inicio = performance.now();
  const valor = acao();
  tempos.push(performance.now() - inicio);
  return valor;
}

// A janela que estava em uso serve de exemplo de app real. Só contagem e tempo são guardados.
const emUso = BigInt(janelaDaFrente());
const leituraReal: number[] = [];
let elementosReais = 0;
for (let i = 0; i < 20; i++) elementosReais = cronometrar(leituraReal, () => olho.retrato(emUso)).length;

const script = fileURLToPath(new URL('janela-de-teste.ps1', import.meta.url));
const processo = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], { stdio: ['ignore', 'pipe', 'inherit'] });
const linhas = createInterface({ input: processo.stdout })[Symbol.asyncIterator]();
const proxima = async (): Promise<string> => {
  const limite = AbortSignal.timeout(15000);
  const estouro = new Promise<never>((_, recusar) => limite.addEventListener('abort', () => recusar(new Error('a janela de teste não respondeu'))));
  const linha = await Promise.race([linhas.next(), estouro]);
  if (linha.done) throw new Error('a janela de teste fechou');
  return linha.value;
};

try {
  const janela = BigInt((await proxima()).replace('aberta ', ''));
  const leitura: number[] = [];
  const reacao: number[] = [];
  const parada: number[] = [];
  let elementos = olho.retrato(janela);
  for (let i = 0; i < 20; i++) elementos = cronometrar(leitura, () => olho.retrato(janela));
  const BOTAO = 50000;
  // Os botões da barra de título são quase quadrados; os da janela de teste, compridos.
  const botoes = elementos.filter((e) => e.tipo === BOTAO && e.largura >= 3 * e.altura);
  if (botoes.length !== 12) throw new Error(`esperados 12 botões, lidos ${botoes.length}`);
  if (elementos.some((e) => e.nome === 'Campo secreto')) throw new Error('o campo de senha foi lido');

  let certos = 0;
  let recusados = 0;
  if (op.clicar) {
    const antes = posicaoDoMouse();
    for (let i = 0; i < vezes; i++) {
      const alvo = botoes[(i * 5) % botoes.length]!;
      const inicio = performance.now();
      if (!clicar(Math.round(alvo.x + alvo.largura / 2), Math.round(alvo.y + alvo.altura / 2), janela)) {
        recusados++;
        continue;
      }
      if ((await proxima()) === `clique ${alvo.nome}`) certos++;
      reacao.push(performance.now() - inicio);
    }
    moverMouse(antes.x, antes.y);

    const vigia = new Worker(new URL('vigia-de-parada.ts', import.meta.url));
    try {
      await once(vigia, 'message');
      for (let i = 0; i < vezes; i++) {
        const percebido = once(vigia, 'message', { signal: AbortSignal.timeout(2000) });
        const inicio = performance.timeOrigin + performance.now();
        if (!apertarEsc(janela)) throw new Error('a janela de teste perdeu o foco');
        parada.push((await percebido)[0] - inicio);
        // Intervalo irregular, para não cair sempre no mesmo ponto da consulta.
        await new Promise((seguir) => setTimeout(seguir, 30 + (i * 7) % 23));
      }
    } finally {
      await vigia.terminate();
    }
  }

  const resultado = {
    maquina: { cpu: cpus()[0]!.model.trim(), sistema: process.platform },
    lerJanelaDeTesteMs: { elementos: elementos.length, ...resumo(leitura) },
    lerJanelaEmUsoMs: { elementos: elementosReais, ...resumo(leituraReal) },
    campoDeSenhaIgnorado: true,
    ...(op.clicar && { clique: { tentativas: vezes, certos, recusados, ateOBotaoReagirMs: resumo(reacao) }, escPercebidoMs: { tentativas: vezes, ...resumo(parada) } }),
  };
  const pasta = new URL('../resultados/', import.meta.url);
  mkdirSync(pasta, { recursive: true });
  writeFileSync(new URL(`tela-${process.platform}.json`, pasta), `${JSON.stringify(resultado, null, 2)}\n`);
  console.log(JSON.stringify(resultado, null, 2));
} finally {
  processo.kill();
}
