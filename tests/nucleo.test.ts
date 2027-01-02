import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Elemento } from '../nucleo/olho/contrato.ts';
import { Frases, separar, TAXA, type Fala } from '../nucleo/ouvido/frases.ts';
import { acharCitado } from '../nucleo/sincronia/citado.ts';

const elemento = (nome: string, extra: Partial<Elemento> = {}): Elemento => ({ nome, tipo: 50000, clicavel: true, x: 0, y: 0, largura: 100, altura: 30, ...extra });

test('acha o elemento citado, sem depender de acento ou maiúscula', () => {
  const tela = [elemento('Salvar'), elemento('Próxima página'), elemento('Arquivo')];
  assert.equal(acharCitado('clica em salvar', tela)?.nome, 'Salvar');
  assert.equal(acharCitado('vai para a proxima pagina', tela)?.nome, 'Próxima página');
  assert.equal(acharCitado('desce um pouco', tela), null);
});

test('prefere o nome mais longo e, no empate, o dito por último', () => {
  const tela = [elemento('Salvar'), elemento('Salvar como'), elemento('Abrir')];
  assert.equal(acharCitado('clica em salvar como', tela)?.nome, 'Salvar como');
  assert.equal(acharCitado('abrir, não, salvar', tela)?.nome, 'Salvar');
});

test('entre nomes iguais, prefere o que aceita clique', () => {
  const tela = [elemento('Enviar', { clicavel: false, tipo: 50020 }), elemento('Enviar')];
  assert.equal(acharCitado('enviar', tela)?.clicavel, true);
});

test('ignora pedaço de palavra, nome curto demais, texto longo e elemento sem tamanho', () => {
  assert.equal(acharCitado('abre o salvador', [elemento('Salvar'), elemento('Salva')]), null);
  assert.equal(acharCitado('clica no x', [elemento('x')]), null);
  const longo = 'um texto corrido com muitas palavras que ninguém chamaria de botão';
  assert.equal(acharCitado(longo, [elemento(longo)]), null);
  assert.equal(acharCitado('salvar', [elemento('Salvar', { largura: 0 })]), null);
});

test('estável é o começo igual em duas leituras seguidas', () => {
  assert.deepEqual(separar('', 'clica em'), ['', 'clica em']);
  assert.deepEqual(separar('clica em sal', 'Clica em salvar.'), ['Clica em', 'salvar.']);
  assert.deepEqual(separar('abre o navegador agora', 'abre o'), ['abre o', '']);
});

const TRECHO_MS = 20;
const trecho = (valor: number) => new Float32Array((TAXA * TRECHO_MS) / 1000).fill(valor);

/** Fala falsa: amostra diferente de zero é voz, e o texto é a quantidade de segundos lidos. */
function falsas(custoMs = 0) {
  let relogio = 0;
  const lidos: number[] = [];
  const frases = new Frases({
    detectar: (t) => t[0] !== 0,
    agora: () => relogio,
    ler: (amostras) => {
      relogio += custoMs;
      lidos.push((amostras.length / TAXA) * 1000);
      return `texto ${lidos.length}`;
    },
  });
  const passar = (ms: number, valor: number): Fala[] => {
    const falas: Fala[] = [];
    for (let i = 0; i < ms; i += TRECHO_MS) {
      const fala = frases.receber(trecho(valor));
      if (fala) falas.push(fala);
    }
    return falas;
  };
  return { frases, passar, lidos };
}

test('silêncio não gera leitura, e a frase guarda o áudio de antes da fala', () => {
  const { passar, lidos } = falsas();
  assert.deepEqual(passar(2000, 0), []);
  assert.equal(lidos.length, 0);
  passar(20, 1);
  assert.equal(lidos[0], 520, 'os 500 ms anteriores entram na primeira leitura');
});

test('dá texto durante a fala e fecha a frase no silêncio', () => {
  const { passar } = falsas();
  const durante = passar(1000, 1);
  assert.ok(durante.length >= 3);
  assert.ok(durante.every((f) => !f.terminou && f.frase === 1));
  const depois = passar(100, 0);
  assert.equal(depois.length, 1);
  assert.ok(depois[0]!.terminou);
  assert.equal(depois[0]!.provisorio, '');
  assert.equal(passar(400, 1)[0]!.frase, 2);
});

test('fala longa é dividida, e nenhuma leitura passa do limite', () => {
  const { passar, lidos } = falsas();
  const falas = passar(30000, 1);
  assert.ok(Math.max(...lidos) <= 6400, `leitura de ${Math.max(...lidos)} ms`);
  assert.ok(falas.at(-1)!.estavel.length > 0, 'o começo já dividido continua no texto');
});

test('em máquina lenta, relê menos vezes', () => {
  const rapida = falsas(50).passar(3000, 1).length;
  const lenta = falsas(600).passar(3000, 1).length;
  assert.ok(lenta < rapida / 2, `${lenta} leituras contra ${rapida}`);
});

test('desligar o microfone no meio fecha a frase, uma vez só', () => {
  const { frases, passar } = falsas();
  passar(500, 1);
  assert.equal(frases.terminar()?.terminou, true);
  assert.equal(frases.terminar(), null);
});

test('o app não tem código de clique nem de teclado até a Fase 3', () => {
  for (const pasta of ['app', 'nucleo']) {
    const raiz = fileURLToPath(new URL(`../${pasta}/`, import.meta.url));
    for (const nome of readdirSync(raiz, { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith('.ts'))) {
      assert.doesNotMatch(readFileSync(join(raiz, nome), 'utf8'), /SendInput|SetCursorPos|CGEventPost|bancada[/]tela/, `${pasta}/${nome}`);
    }
  }
});
