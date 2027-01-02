// Baixa o que o app precisa para ouvir: cerca de 100 MB, uma vez. O que já existe não é baixado de novo.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { DETECTOR_DE_FALA, MODELO_DE_VOZ, PASTA_MODELOS } from '../nucleo/modelos.ts';

async function baixar(url: string, sha256: string): Promise<Buffer> {
  console.log(`baixando ${basename(url)}`);
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`${url}: ${resposta.status}`);
  const dados = Buffer.from(await resposta.arrayBuffer());
  if (createHash('sha256').update(dados).digest('hex') !== sha256) throw new Error(`${url}: o arquivo não é o esperado`);
  return dados;
}

mkdirSync(PASTA_MODELOS, { recursive: true });
if (!existsSync(DETECTOR_DE_FALA.arquivo)) writeFileSync(DETECTOR_DE_FALA.arquivo, await baixar(DETECTOR_DE_FALA.url, DETECTOR_DE_FALA.sha256));

if (!existsSync(MODELO_DE_VOZ.pasta)) {
  // Extrai ao lado e só troca de nome no fim: uma queda não deixa pasta pela metade.
  const temporaria = `${MODELO_DE_VOZ.pasta}.parcial`;
  rmSync(temporaria, { recursive: true, force: true });
  mkdirSync(temporaria, { recursive: true });
  writeFileSync(join(temporaria, 'pacote'), await baixar(MODELO_DE_VOZ.url, MODELO_DE_VOZ.sha256));
  const { status, error } = spawnSync('tar', ['-xf', 'pacote'], { cwd: temporaria, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) throw new Error(`tar terminou com código ${status}`);
  renameSync(join(temporaria, basename(MODELO_DE_VOZ.pasta)), MODELO_DE_VOZ.pasta);
  rmSync(temporaria, { recursive: true, force: true });
}
console.log('pronto para abrir: npm start');
