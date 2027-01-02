import { parentPort } from 'node:worker_threads';
import { escApertado } from './macos.ts';

const CONSULTA_MS = 5;
let antes = false;
escApertado();
setInterval(() => {
  const agora = escApertado();
  if (agora && !antes) parentPort!.postMessage(performance.timeOrigin + performance.now());
  antes = agora;
}, CONSULTA_MS);
parentPort!.postMessage('pronto');
