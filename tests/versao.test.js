import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

const pacote = JSON.parse(ler('package.json'));
const trava = JSON.parse(ler('package-lock.json'));

// Cada entrada do CHANGELOG começa em um título de nível 2.
const entradas = ler('CHANGELOG.md')
  .split(/^## /m)
  .slice(1)
  .map((bloco) => {
    const [titulo] = bloco.split(/\r?\n/);
    const versao = titulo.match(/^v(\d+\.\d+\.\d+) — \d{2}\/\d{2}\/\d{4}$/)?.[1];
    return { titulo, versao, bloco };
  });

const comparar = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

test('a versão é a mesma em todos os lugares', () => {
  assert.match(pacote.version, /^\d+\.\d+\.\d+$/);
  assert.equal(trava.version, pacote.version, 'package-lock.json diferente do package.json');
  assert.equal(trava.packages[''].version, pacote.version, 'package-lock.json diferente do package.json');
  assert.equal(entradas[0]?.versao, pacote.version, 'topo do CHANGELOG.md diferente do package.json');
});

test('cada entrada do CHANGELOG tem título válido e a linha "Fora do app"', () => {
  for (const { titulo, versao, bloco } of entradas) {
    assert.ok(versao, `título fora do formato "vX.Y.Z — dd/mm/aaaa": ${titulo}`);
    assert.match(bloco, /^- \*\*Fora do app:\*\* \S/m, `falta a linha "Fora do app" em v${versao}`);
  }
});

test('as versões do CHANGELOG não se repetem e a mais nova está no topo', () => {
  for (let i = 1; i < entradas.length; i++) {
    const [nova, antiga] = [entradas[i - 1].versao, entradas[i].versao];
    assert.ok(comparar(nova, antiga) > 0, `v${nova} está acima de v${antiga}, mas não é maior`);
  }
});
