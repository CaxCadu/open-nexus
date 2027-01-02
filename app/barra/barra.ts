import type { Situacao } from '../mensagens.ts';
import type { Ponte } from '../ponte.ts';

declare global {
  interface Window {
    nexus: Ponte;
  }
}

const TAXA = 16000;
const RECADOS = {
  parado: 'Clique no microfone para começar',
  preparando: 'Preparando a voz…',
  ouvindo: 'Pode falar',
};

const pegar = (id: string) => document.getElementById(id)!;
const microfone = pegar('microfone');
const estavel = pegar('estavel');
const provisorio = pegar('provisorio');
const citado = pegar('citado');

let fechar: (() => void) | null = null;
let estadoAtual: Situacao['estado'] = 'parado';

function mostrar({ estado, aviso, fala, citado: alvo }: Situacao): void {
  estadoAtual = estado;
  document.body.dataset.estado = estado;
  const ligado = estado === 'ouvindo' || estado === 'preparando';
  microfone.setAttribute('aria-pressed', String(ligado));
  microfone.setAttribute('aria-label', ligado ? 'Desligar o microfone' : 'Ligar o microfone');

  const comFala = fala !== null && Boolean(fala.estavel || fala.provisorio);
  estavel.textContent = comFala ? fala.estavel : estado === 'erro' ? aviso : RECADOS[estado];
  estavel.classList.toggle('recado', !comFala && estado !== 'erro');
  provisorio.textContent = comFala ? fala.provisorio : '';
  citado.textContent = alvo ? `Na tela: ${alvo.nome} (${alvo.tipo})` : estado === 'erro' ? '' : aviso;

  if (estado !== 'ouvindo') {
    fechar?.();
    fechar = null;
  }
}

async function abrirMicrofone(porta: MessagePort): Promise<void> {
  const fluxo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const audio = new AudioContext({ sampleRate: TAXA });
  const encerrar = () => {
    for (const trilha of fluxo.getTracks()) trilha.stop();
    void audio.close();
    porta.close();
    microfone.style.removeProperty('--volume');
  };
  // A pessoa pode ter desligado enquanto o sistema abria o microfone.
  if (estadoAtual !== 'ouvindo') {
    encerrar();
    return;
  }
  fechar?.();
  fechar = encerrar;
  await audio.audioWorklet.addModule('microfone.js');
  if (fechar !== encerrar) return;
  const captura = new AudioWorkletNode(audio, 'microfone', { numberOfOutputs: 0 });
  captura.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    porta.postMessage(data);
    let pico = 0;
    for (const amostra of data) pico = Math.max(pico, Math.abs(amostra));
    microfone.style.setProperty('--volume', Math.min(1, pico * 2).toFixed(2));
  };
  audio.createMediaStreamSource(fluxo).connect(captura);
  for (const trilha of fluxo.getTracks()) trilha.onended = () => window.nexus.semMicrofone();
}

window.addEventListener('message', ({ data, ports }) => {
  if (data === 'microfone' && ports[0]) abrirMicrofone(ports[0]).catch(() => window.nexus.semMicrofone());
});
microfone.addEventListener('click', () => window.nexus.alternar());
pegar('sair').addEventListener('click', () => window.nexus.sair());
window.nexus.aoMudar(mostrar);
window.nexus.pronta();
