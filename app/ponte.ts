// Único caminho entre a barra e o resto do app.
import { contextBridge, ipcRenderer } from 'electron';
import type { Situacao } from './mensagens.ts';

const ponte = {
  alternar: () => ipcRenderer.send('alternar'),
  sair: () => ipcRenderer.send('sair'),
  pronta: () => ipcRenderer.send('pronta'),
  semMicrofone: () => ipcRenderer.send('sem-microfone'),
  aoMudar: (mostrar: (situacao: Situacao) => void) => {
    ipcRenderer.on('situacao', (_, situacao: Situacao) => mostrar(situacao));
  },
};
export type Ponte = typeof ponte;

contextBridge.exposeInMainWorld('nexus', ponte);
// Portas não atravessam o contextBridge; window.postMessage é o caminho previsto pelo Electron.
ipcRenderer.on('microfone', ({ ports }) => window.postMessage('microfone', '*', [...ports]));
