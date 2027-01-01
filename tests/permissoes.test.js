import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { permissions } = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));

test('o assistente continua sem poder fazer o que é só do dono', () => {
  for (const regra of ['Bash(git tag *)', 'Bash(git push * main)', 'Bash(gh secret *)', 'PowerShell(git tag *)']) {
    assert.ok(permissions.deny.includes(regra), `falta em deny: ${regra}`);
  }
});

test('commit, push, PR e merge pedem confirmação', () => {
  for (const regra of ['Bash(git commit *)', 'Bash(git push *)', 'Bash(gh pr create *)', 'Bash(gh pr merge *)']) {
    assert.ok(permissions.ask.includes(regra), `falta em ask: ${regra}`);
  }
});
