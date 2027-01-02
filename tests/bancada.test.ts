import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { percentil, RelogioDeFila } from '../bancada/comum/tempos.ts';
import { erros, momentos, palavras } from '../bancada/voz/texto.ts';
import { fimDaFala, lerWav } from '../bancada/voz/wav.ts';

test('a bancada macOS recusa contagem inválida ou plataforma incompatível antes de ler a tela', () => {
  const roteiro = fileURLToPath(new URL('../bancada/tela/medir-macos.ts', import.meta.url));
  const execucao = spawnSync(process.execPath, [roteiro, '--clicar', '--vezes', '0'], { encoding: 'utf8' });
  assert.equal(execucao.status, 1);
  assert.match(
    execucao.stderr,
    process.platform === 'darwin' ? /--vezes exige um inteiro positivo/ : /só roda no macOS/,
  );
});

test('percentil devolve um valor medido', () => {
  assert.equal(percentil([30, 10, 20], 50), 20);
  assert.equal(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95), 10);
  assert.ok(Number.isNaN(percentil([], 50)));
});

test('o atraso se acumula quando a máquina não acompanha o áudio', () => {
  const relogio = new RelogioDeFila();
  assert.equal(relogio.executar(100, 150), 250);
  assert.equal(relogio.executar(200, 150), 400); // esperou o anterior
  assert.equal(relogio.executar(900, 10), 910); // a fila já estava vazia
});

test('a comparação ignora acento, maiúscula e pontuação', () => {
  assert.deepEqual(palavras('Não, o OUTRO!'), ['nao', 'o', 'outro']);
  assert.deepEqual(palavras('  '), []);
});

test('conta trocas, faltas e sobras', () => {
  const dita = palavras('clica em salvar');
  assert.equal(erros(dita, palavras('Clica em salvar.')), 0);
  assert.equal(erros(dita, palavras('clica salvar')), 1);
  assert.equal(erros(dita, palavras('clica em salvar agora')), 1);
  assert.equal(erros(dita, palavras('clique em saltar')), 2);
  assert.equal(erros(dita, []), 3);
});

test('a palavra só é estável depois da última mudança', () => {
  const parciais = [
    { ms: 100, texto: 'abre' },
    { ms: 200, texto: 'abre o' },
    { ms: 300, texto: 'abra o' },
    { ms: 400, texto: 'abre o navegador' },
  ];
  assert.deepEqual(momentos(parciais, 0, 'abre'), { apareceu: 100, estavel: 400 });
  assert.deepEqual(momentos(parciais, 2, 'navegador'), { apareceu: 400, estavel: 400 });
  assert.equal(momentos(parciais, 2, 'chrome'), null);
});

test('lê WAV de 16 bits e acha o fim da fala', () => {
  const taxa = 1000;
  const dados = Buffer.alloc(200 * 2);
  for (let i = 0; i < 120; i++) dados.writeInt16LE(i % 2 ? 16384 : -16384, i * 2);
  const cabecalho = Buffer.alloc(44);
  cabecalho.write('RIFF', 0, 'latin1');
  cabecalho.write('WAVEfmt ', 8, 'latin1');
  cabecalho.writeUInt32LE(16, 16);
  cabecalho.writeUInt16LE(1, 20);
  cabecalho.writeUInt16LE(1, 22);
  cabecalho.writeUInt32LE(taxa, 24);
  cabecalho.writeUInt16LE(16, 34);
  cabecalho.write('data', 36, 'latin1');
  cabecalho.writeUInt32LE(dados.length, 40);
  const pasta = mkdtempSync(join(tmpdir(), 'bancada-'));
  try {
    const arquivo = join(pasta, 'a.wav');
    writeFileSync(arquivo, Buffer.concat([cabecalho, dados]));
    const audio = lerWav(arquivo);
    assert.equal(audio.taxa, taxa);
    assert.equal(audio.amostras.length, 200);
    assert.equal(audio.amostras[1], 0.5);
    assert.equal(fimDaFala(audio), 120);
  } finally {
    rmSync(pasta, { recursive: true });
  }
});
