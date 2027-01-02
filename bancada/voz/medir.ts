// Mede precisão e atraso de cada modelo de voz com o áudio chegando no ritmo do microfone.
// Sem --modelo, mede o escolhido; "--modelo todos" mede todos.
// Uso: node bancada/voz/medir.ts [--modelo id|todos] [--threads 4] [--humanas 40] [--idioma pt-BR]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { percentil, RelogioDeFila } from '../comum/tempos.ts';
import { abrir, CANDIDATOS, ESCOLHIDO, type Escuta } from './candidatos.ts';
import { erros, momentos, palavras, type Parcial } from './texto.ts';
import { fimDaFala, lerWav, type Audio } from './wav.ts';

const { values: op } = parseArgs({
  options: {
    modelo: { type: 'string', default: ESCOLHIDO },
    threads: { type: 'string', default: '4' },
    humanas: { type: 'string', default: '40' },
    idioma: { type: 'string', default: 'pt-BR' },
  },
});

const AUDIOS = fileURLToPath(new URL('../audios/', import.meta.url));
const RESULTADOS = fileURLToPath(new URL('../resultados/', import.meta.url));
const MICROFONE_MS = 20;
// O microfone fica aberto antes da fala. Sem este silêncio, os modelos perdem a primeira palavra.
const SILENCIO_ANTES_MS = 1000;
const SILENCIO_DEPOIS_MS = 1500;

interface Passagem {
  parciais: Parcial[];
  final: string;
  processamentoMs: number;
  audioMs: number;
}

function ouvir(escuta: Escuta, { amostras, taxa }: Audio): Passagem {
  const comSilencio = new Float32Array((taxa * (SILENCIO_ANTES_MS + SILENCIO_DEPOIS_MS)) / 1000 + amostras.length);
  comSilencio.set(amostras, (taxa * SILENCIO_ANTES_MS) / 1000);
  const passo = (taxa * MICROFONE_MS) / 1000;
  const relogio = new RelogioDeFila();
  const parciais: Parcial[] = [];
  let processamentoMs = 0;
  let final = '';
  const anotar = (chegadaMs: number, acao: () => string | null) => {
    const inicio = performance.now();
    const texto = acao();
    const duracao = performance.now() - inicio;
    processamentoMs += duracao;
    // Tempos contados a partir do início da gravação original.
    const ms = relogio.executar(chegadaMs, duracao) - SILENCIO_ANTES_MS;
    if (texto !== null && texto !== final) {
      final = texto;
      parciais.push({ ms, texto });
    }
  };
  for (let i = 0; i < comSilencio.length; i += passo) {
    const trecho = comSilencio.slice(i, i + passo);
    anotar(((i + trecho.length) / taxa) * 1000, () => escuta.receber(trecho, taxa));
  }
  anotar((comSilencio.length / taxa) * 1000, () => escuta.terminar());
  return { parciais, final, processamentoMs, audioMs: (comSilencio.length / taxa) * 1000 };
}

interface Comando {
  arquivo: string;
  texto: string;
  inicios: number[];
}

const comandos: Comando[] = JSON.parse(readFileSync(join(AUDIOS, 'comandos/lista.json'), 'utf8').replace(/^﻿/, ''));

// dev.tsv do FLEURS: id, arquivo, texto original, texto normalizado, ...
const humanas = readFileSync(join(AUDIOS, 'fleurs/dev.tsv'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((linha) => linha.split('\t'))
  // Espalhada pelo arquivo, porque linhas vizinhas repetem a mesma frase.
  .filter((_, i, todas) => i % Math.max(1, Math.floor(todas.length / Number(op.humanas))) === 0)
  .slice(0, Number(op.humanas))
  .map((c) => ({ arquivo: join(AUDIOS, 'fleurs/dev', c[1]!), texto: c[3]! }));

const r = (n: number, casas = 0) => (Number.isFinite(n) ? Number(n.toFixed(casas)) : null);

for (const candidato of CANDIDATOS.filter((c) => op.modelo === 'todos' || c.id === op.modelo)) {
  const nova = abrir(candidato, Number(op.threads), op.idioma);
  // A primeira leitura carrega memória e não representa o uso contínuo.
  ouvir(nova(true), lerWav(join(AUDIOS, 'comandos', comandos[1]!.arquivo)));

  const apareceu: number[] = [];
  const estavel: number[] = [];
  const falhas: { dito: string; ouvido: string }[] = [];
  const uso: number[] = [];
  for (const comando of comandos) {
    const audio = lerWav(join(AUDIOS, 'comandos', comando.arquivo));
    const passagem = ouvir(nova(true), audio);
    uso.push(passagem.processamentoMs / passagem.audioMs);
    const ditas = palavras(comando.texto);
    if (erros(ditas, palavras(passagem.final)) > 0) {
      falhas.push({ dito: comando.texto, ouvido: passagem.final });
      continue;
    }
    ditas.forEach((palavra, i) => {
      // O Windows informa o início de cada palavra; o fim é o início da seguinte.
      const fim = comando.inicios[i + 1] ?? fimDaFala(audio);
      const momento = momentos(passagem.parciais, i, palavra)!;
      apareceu.push(momento.apareceu - fim);
      estavel.push(momento.estavel - fim);
    });
  }

  // Aqui importa a precisão, então quem relê tudo lê uma vez só, no fim.
  let totalErros = 0;
  let totalPalavras = 0;
  const usoHumanas: number[] = [];
  for (const { arquivo, texto } of humanas) {
    const passagem = ouvir(nova(false), lerWav(arquivo));
    const ditas = palavras(texto);
    totalErros += erros(ditas, palavras(passagem.final));
    totalPalavras += ditas.length;
    usoHumanas.push(passagem.processamentoMs / passagem.audioMs);
  }

  const resultado = {
    modelo: candidato.id,
    modo: candidato.modo,
    threads: Number(op.threads),
    idioma: op.idioma,
    maquina: { cpu: cpus()[0]!.model.trim(), sistema: process.platform },
    comandos: {
      total: comandos.length,
      certos: comandos.length - falhas.length,
      palavraAteTextoMs: { mediana: r(percentil(apareceu, 50)), p95: r(percentil(apareceu, 95)) },
      palavraAteEstavelMs: { mediana: r(percentil(estavel, 50)), p95: r(percentil(estavel, 95)) },
      // Acima de 1, a máquina não acompanha a fala.
      usoDoTempoReal: { mediana: r(percentil(uso, 50), 2), p95: r(percentil(uso, 95), 2) },
      falhas,
    },
    vozHumana: {
      gravacoes: humanas.length,
      palavras: totalPalavras,
      erroPorPalavra: r((100 * totalErros) / totalPalavras, 1),
      usoDoTempoReal: { mediana: r(percentil(usoHumanas, 50), 2), p95: r(percentil(usoHumanas, 95), 2) },
    },
  };
  mkdirSync(RESULTADOS, { recursive: true });
  writeFileSync(join(RESULTADOS, `voz-${process.platform}-${candidato.id}.json`), `${JSON.stringify(resultado, null, 2)}\n`);
  console.log(JSON.stringify(resultado, null, 2));
}
