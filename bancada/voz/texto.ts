/** Minúsculas, sem acento nem pontuação, para comparar o que foi dito e não como foi escrito. */
export function palavras(texto: string): string[] {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

/** Trocas, faltas e sobras entre as duas listas (distância de Levenshtein por palavra). */
export function erros(referencia: readonly string[], ouvido: readonly string[]): number {
  let linha = Array.from({ length: ouvido.length + 1 }, (_, i) => i);
  for (let i = 1; i <= referencia.length; i++) {
    const nova = [i];
    for (let j = 1; j <= ouvido.length; j++) {
      const troca = linha[j - 1]! + (referencia[i - 1] === ouvido[j - 1] ? 0 : 1);
      nova.push(Math.min(troca, linha[j]! + 1, nova[j - 1]! + 1));
    }
    linha = nova;
  }
  return linha[ouvido.length]!;
}

export interface Parcial {
  ms: number;
  texto: string;
}

/**
 * Quando a palavra de índice `i` apareceu pela primeira vez e quando parou de mudar.
 * Só faz sentido se o texto final acertou a frase inteira.
 */
export function momentos(parciais: readonly Parcial[], i: number, esperada: string): { apareceu: number; estavel: number } | null {
  let apareceu: number | null = null;
  let estavel: number | null = null;
  for (const { ms, texto } of parciais) {
    if (palavras(texto)[i] === esperada) {
      apareceu ??= ms;
      estavel ??= ms;
    } else {
      estavel = null;
    }
  }
  return apareceu === null || estavel === null ? null : { apareceu, estavel };
}
