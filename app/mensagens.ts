import type { Retrato } from '../nucleo/olho/contrato.ts';
import type { Fala } from '../nucleo/ouvido/frases.ts';

/** O que a barra mostra. */
export interface Situacao {
  estado: 'parado' | 'preparando' | 'ouvindo' | 'erro';
  aviso: string;
  fala: Fala | null;
  citado: { nome: string; tipo: string } | null;
}

export type DoOuvido = { tipo: 'pronto' } | { tipo: 'comecou' } | { tipo: 'fala'; fala: Fala; atrasoMs: number };

export type ParaOlho = { tipo: 'olhar'; ligado: boolean } | { tipo: 'agora' };
export type DoOlho = { tipo: 'retrato'; retrato: Retrato } | { tipo: 'falhou'; motivo: string };
