// Ensaio: roda o app inteiro com os comandos gravados no lugar do microfone, e mede.
// Uso: npm run app:ensaio -- --segundos=60
// O microfone de verdade nunca é aberto neste modo.
import { app } from 'electron';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { percentil } from '../bancada/comum/tempos.ts';
import type { Retrato } from '../nucleo/olho/contrato.ts';
import { TAXA, type Fala } from '../nucleo/ouvido/frases.ts';

const COMANDOS = fileURLToPath(new URL('../bancada/audios/comandos/', import.meta.url));
const RESULTADOS = fileURLToPath(new URL('../bancada/resultados/', import.meta.url));
const MEDIR_A_CADA_MS = 5000;

/** Um WAV só, com todos os comandos e uma pausa antes de cada um. O Chromium repete do começo. */
function juntarComandos(): string {
  const pausa = Buffer.alloc(TAXA * 2 * 1.5);
  const som = Buffer.concat(
    readdirSync(COMANDOS)
      .filter((nome) => nome.endsWith('.wav'))
      .flatMap((nome) => {
        const wav = readFileSync(join(COMANDOS, nome));
        return [pausa, wav.subarray(wav.indexOf('data', 12, 'latin1') + 8)];
      }),
  );
  const c = Buffer.alloc(44);
  c.write('RIFF', 0, 'latin1');
  c.writeUInt32LE(36 + som.length, 4);
  c.write('WAVEfmt ', 8, 'latin1');
  c.writeUInt32LE(16, 16);
  c.writeUInt16LE(1, 20);
  c.writeUInt16LE(1, 22);
  c.writeUInt32LE(TAXA, 24);
  c.writeUInt32LE(TAXA * 2, 28);
  c.writeUInt16LE(2, 32);
  c.writeUInt16LE(16, 34);
  c.write('data', 36, 'latin1');
  c.writeUInt32LE(som.length, 40);
  const arquivo = join(tmpdir(), 'open-nexus-ensaio.wav');
  writeFileSync(arquivo, Buffer.concat([c, som]));
  return arquivo;
}

const arredondar = (n: number) => Math.round(n * 10) / 10;
const resumo = (v: number[]) => ({ total: v.length, mediana: arredondar(percentil(v, 50)), p95: arredondar(percentil(v, 95)) });
const media = (v: number[]) => arredondar(v.reduce((a, b) => a + b, 0) / v.length);

export function prepararEnsaio() {
  if (!app.commandLine.hasSwitch('ensaio')) return null;
  const segundos = Number(app.commandLine.getSwitchValue('segundos') || 60);
  if (!(segundos >= 10)) throw new Error('--segundos exige pelo menos 10');
  app.commandLine.appendSwitch('use-fake-device-for-media-stream');
  app.commandLine.appendSwitch('use-file-for-fake-audio-capture', juntarComandos());

  const atrasos: number[] = [];
  const leituras: number[] = [];
  const frases: string[] = [];
  const memoria: number[] = [];
  const processador: number[] = [];
  let ultimaFala = 0;
  let maiorSilencioMs = 0;
  let antesDeReligar = 0;

  const terminar = () => {
    const quarto = Math.max(1, Math.floor(memoria.length / 4));
    const resultado = {
      segundos,
      frases: { antesDeReligar, depois: frases.length - antesDeReligar },
      // Um valor alto denuncia travamento: a gravação nunca fica mais de uns 5 s sem fala.
      maiorTempoSemFalaMs: arredondar(Math.max(maiorSilencioMs, performance.now() - ultimaFala)),
      leituraDeVozMs: resumo(atrasos),
      leituraDeTelaMs: resumo(leituras),
      memoriaMB: { primeiroQuarto: media(memoria.slice(0, quarto)), ultimoQuarto: media(memoria.slice(-quarto)), maior: arredondar(Math.max(...memoria)) },
      processadorPorCento: resumo(processador),
      primeirasFrases: frases.slice(0, 20),
    };
    mkdirSync(RESULTADOS, { recursive: true });
    writeFileSync(join(RESULTADOS, `app-${process.platform}-${segundos}s.json`), `${JSON.stringify(resultado, null, 2)}\n`);
    console.log(JSON.stringify(resultado, null, 2));
    app.quit();
  };

  return {
    fala(fala: Fala, atrasoMs: number) {
      const agora = performance.now();
      if (ultimaFala) maiorSilencioMs = Math.max(maiorSilencioMs, agora - ultimaFala);
      ultimaFala = agora;
      atrasos.push(atrasoMs);
      if (fala.terminou) frases.push(fala.estavel);
    },
    retrato(retrato: Retrato) {
      leituras.push(retrato.leituraMs);
    },
    /** Na metade, o microfone é desligado e ligado de novo, como a pessoa faria. */
    comecar(religar: () => void) {
      app.getAppMetrics(); // a primeira consulta de processador é sempre zero
      setInterval(() => {
        const processos = app.getAppMetrics();
        memoria.push(processos.reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024);
        processador.push(processos.reduce((n, p) => n + p.cpu.percentCPUUsage, 0));
      }, MEDIR_A_CADA_MS);
      setTimeout(() => {
        antesDeReligar = frases.length;
        religar();
      }, segundos * 500);
      setTimeout(terminar, segundos * 1000);
    },
  };
}
