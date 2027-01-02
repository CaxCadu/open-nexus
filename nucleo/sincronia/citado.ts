import type { Elemento } from '../olho/contrato.ts';
import { palavras } from '../texto.ts';

const MAXIMO_DE_PALAVRAS = 8;
const MINIMO_DE_LETRAS = 3;

/**
 * Elemento da tela cujo nome foi dito. Vence o nome mais longo; no empate, o dito por
 * último, depois o que aceita clique e, por fim, o menor.
 */
export function acharCitado(fala: string, elementos: readonly Elemento[]): Elemento | null {
  const ditas = palavras(fala);
  let melhor: { elemento: Elemento; nota: number[] } | null = null;
  for (const elemento of elementos) {
    if (elemento.largura <= 0 || elemento.altura <= 0) continue;
    const nome = palavras(elemento.nome);
    if (nome.length === 0 || nome.length > MAXIMO_DE_PALAVRAS || nome.join('').length < MINIMO_DE_LETRAS) continue;
    const posicao = ultimaPosicao(ditas, nome);
    if (posicao < 0) continue;
    const nota = [nome.length, posicao, Number(elemento.clicavel), -elemento.largura * elemento.altura];
    if (!melhor || maior(nota, melhor.nota)) melhor = { elemento, nota };
  }
  return melhor?.elemento ?? null;
}

function ultimaPosicao(ditas: readonly string[], nome: readonly string[]): number {
  for (let i = ditas.length - nome.length; i >= 0; i--) {
    if (nome.every((palavra, j) => ditas[i + j] === palavra)) return i;
  }
  return -1;
}

function maior(a: readonly number[], b: readonly number[]): boolean {
  const i = a.findIndex((valor, k) => valor !== b[k]);
  return i >= 0 && a[i]! > b[i]!;
}
