// Consulta o Esc em uma thread separada, para a parada não depender do resto do app.
import { parentPort } from 'node:worker_threads';
import { escApertado } from './windows.ts';

const CONSULTA_MS = 5;
let antes = false;
escApertado(); // descarta o que foi apertado antes de começar
setInterval(() => {
  const agora = escApertado();
  if (agora && !antes) parentPort!.postMessage(performance.timeOrigin + performance.now());
  antes = agora;
}, CONSULTA_MS);
parentPort!.postMessage('pronto');
