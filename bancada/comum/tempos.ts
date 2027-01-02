/** Percentil pelo método do posto mais próximo: sempre devolve um valor que foi medido. */
export function percentil(valores: readonly number[], p: number): number {
  if (valores.length === 0) return Number.NaN;
  const ordenados = [...valores].sort((a, b) => a - b);
  const posto = Math.max(1, Math.ceil((p / 100) * ordenados.length));
  return ordenados[posto - 1]!;
}

/**
 * Relógio de uma fila com um só trabalhador. O áudio chega na hora certa, mas o
 * processamento só começa quando o anterior acaba; se a máquina não acompanha,
 * o atraso se acumula, como aconteceria com o microfone aberto.
 */
export class RelogioDeFila {
  agora = 0;

  executar(chegadaMs: number, duracaoMs: number): number {
    this.agora = Math.max(this.agora, chegadaMs) + duracaoMs;
    return this.agora;
  }
}
