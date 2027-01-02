// Processo do ouvido: recebe o microfone direto da barra e devolve texto ao principal.
import { availableParallelism } from 'node:os';
import { juntar } from '../nucleo/ouvido/frases.ts';
import { abrirOuvido } from '../nucleo/ouvido/motor.ts';
import type { DoOuvido } from './mensagens.ts';

const avisar = (mensagem: DoOuvido) => process.parentPort.postMessage(mensagem);
// Metade da máquina fica livre para os programas da pessoa.
const nova = abrirOuvido(Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))));

process.parentPort.on('message', ({ ports }) => {
  const [microfone] = ports;
  if (!microfone) return;
  const frases = nova();
  let fila: Float32Array[] = [];
  let chegada = 0;
  let agendado = false;
  let fraseAtual = 0;

  // Uma leitura ocupa o processo; o que chegou enquanto isso é tratado de uma vez só.
  const esvaziar = () => {
    agendado = false;
    const trecho = juntar(...fila);
    fila = [];
    const recebidoEm = chegada;
    const fala = frases.receber(trecho);
    if (!fala) return;
    if (fala.frase !== fraseAtual) avisar({ tipo: 'comecou' });
    fraseAtual = fala.frase;
    avisar({ tipo: 'fala', fala, atrasoMs: performance.now() - recebidoEm });
  };

  microfone.on('message', ({ data }) => {
    fila.push(data as Float32Array);
    chegada = performance.now();
    if (!agendado) {
      agendado = true;
      setImmediate(esvaziar);
    }
  });
  microfone.start();
});

avisar({ tipo: 'pronto' });
