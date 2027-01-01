import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

const { fases } = JSON.parse(ler('docs/fases.json'));

test('as fases estão em ordem, sem saltos, e todas têm entrega e porta', () => {
  assert.deepEqual(fases.map((fase) => fase.numero), fases.map((_, i) => i));
  for (const { numero, nome, entrega, porta } of fases) {
    assert.ok(nome && entrega && porta, `fase ${numero} incompleta`);
  }
});

test('há uma única fase atual, com as anteriores concluídas e as seguintes pendentes', () => {
  const atual = fases.findIndex((fase) => fase.estado === 'atual');
  assert.notEqual(atual, -1, 'nenhuma fase está como "atual"');
  fases.forEach(({ numero, estado }, i) => {
    const esperado = i < atual ? 'concluida' : i === atual ? 'atual' : 'pendente';
    assert.equal(estado, esperado, `estado errado na fase ${numero}`);
  });
});

test('o plano e a situação têm as mesmas fases', () => {
  const noPlano = [...ler('docs/PLANO.md').matchAll(/^\| \*\*(\d+)\. (.+?)\*\* \|/gm)].map(([, n, nome]) => `${n}. ${nome}`);
  assert.deepEqual(noPlano, fases.map(({ numero, nome }) => `${numero}. ${nome}`));
});

test('AGENTS.md e CLAUDE.md trazem a mesma regra de aviso', () => {
  const regra = (arquivo) => ler(arquivo).match(/^## Obrigatório: avise sobre as fases\r?\n[\s\S]*?(?=^## )/m)?.[0];
  assert.ok(regra('AGENTS.md'), 'falta a regra em AGENTS.md');
  assert.equal(regra('CLAUDE.md'), regra('AGENTS.md'));
});

test('o Claude Code roda o aviso ao abrir a sessão', () => {
  const { hooks } = JSON.parse(ler('.claude/settings.json'));
  const comandos = hooks.SessionStart.flatMap((grupo) => grupo.hooks.map((gancho) => gancho.command));
  assert.ok(comandos.some((comando) => comando.includes('scripts/aviso-fases.js')));
});

test('o aviso mostra a fase atual e todas as restantes', () => {
  const aviso = execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/aviso-fases.js', import.meta.url))], { encoding: 'utf8' });
  for (const { numero, nome, estado } of fases) {
    if (estado === 'atual') assert.ok(aviso.includes(`Fase ${numero} de ${fases.at(-1).numero}: ${nome}`));
    if (estado === 'pendente') assert.ok(aviso.includes(`${numero}. ${nome}`), `falta a fase ${numero} no aviso`);
  }
});
