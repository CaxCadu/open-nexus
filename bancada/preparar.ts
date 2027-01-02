// Baixa o modelo de voz escolhido e as gravações públicas, e gera os comandos falados.
// O que já existe não é baixado de novo. Com --todos, baixa também os modelos descartados (cerca de 3 GB).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { CANDIDATOS, ESCOLHIDO, PASTA_MODELOS } from './voz/candidatos.ts';

const { values: op } = parseArgs({ options: { todos: { type: 'boolean', default: false } } });
const AUDIOS = fileURLToPath(new URL('audios/', import.meta.url));
const MODELOS_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models';
// FLEURS, do Google, licença CC BY 4.0: pessoas lendo frases em português do Brasil.
const FLEURS_URL = 'https://huggingface.co/datasets/google/fleurs/resolve/main/data/pt_br';

function rodar(programa: string, ...args: string[]): void {
  const { status, error } = spawnSync(programa, args, { stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) throw new Error(`${programa} terminou com código ${status}`);
}

/** Baixa e extrai ao lado, e só troca de nome no fim: uma queda não deixa pasta pela metade. */
function extrair(url: string, destino: string, pastaNoPacote: string): void {
  if (existsSync(destino)) return;
  const temporaria = `${destino}.parcial`;
  rmSync(temporaria, { recursive: true, force: true });
  mkdirSync(temporaria, { recursive: true });
  const pacote = join(temporaria, 'pacote');
  console.log(`baixando ${url}`);
  rodar('curl', '-fL', '--retry', '3', '-o', pacote, url);
  rodar('tar', '-xf', pacote, '-C', temporaria);
  renameSync(join(temporaria, pastaNoPacote), destino);
  rmSync(temporaria, { recursive: true, force: true });
}

for (const { pasta } of CANDIDATOS.filter((c) => op.todos || c.id === ESCOLHIDO)) extrair(`${MODELOS_URL}/${pasta}.tar.bz2`, join(PASTA_MODELOS, pasta), pasta);

const fleurs = join(AUDIOS, 'fleurs');
mkdirSync(fleurs, { recursive: true });
if (!existsSync(join(fleurs, 'dev.tsv'))) rodar('curl', '-fL', '-o', join(fleurs, 'dev.tsv'), `${FLEURS_URL}/dev.tsv`);
extrair(`${FLEURS_URL}/audio/dev.tar.gz`, join(fleurs, 'dev'), 'dev');

const comandos = join(AUDIOS, 'comandos');
if (!existsSync(join(comandos, 'lista.json'))) {
  if (process.platform !== 'win32') {
    throw new Error('Os comandos falados são gerados pelo Windows. Copie bancada/audios/comandos de uma máquina Windows.');
  }
  mkdirSync(comandos, { recursive: true });
  const aqui = (nome: string) => fileURLToPath(new URL(`voz/${nome}`, import.meta.url));
  rodar('powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', aqui('falar.ps1'), '-Comandos', aqui('comandos.json'), '-Saida', comandos);
}
console.log('bancada pronta');
