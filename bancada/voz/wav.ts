import { readFileSync } from 'node:fs';

export interface Audio {
  amostras: Float32Array;
  taxa: number;
}

/** Lê WAV mono em PCM de 16 bits ou ponto flutuante de 32 bits. */
export function lerWav(caminho: string): Audio {
  const b = readFileSync(caminho);
  if (b.toString('latin1', 0, 4) !== 'RIFF') throw new Error(`não é WAV: ${caminho}`);
  let formato = 0;
  let canais = 0;
  let taxa = 0;
  let bits = 0;
  for (let p = 12; p + 8 <= b.length; ) {
    const nome = b.toString('latin1', p, p + 4);
    const tamanho = b.readUInt32LE(p + 4);
    const inicio = p + 8;
    if (nome === 'fmt ') {
      formato = b.readUInt16LE(inicio);
      canais = b.readUInt16LE(inicio + 2);
      taxa = b.readUInt32LE(inicio + 4);
      bits = b.readUInt16LE(inicio + 14);
      // No formato extensível, o tipo real está no início do subformato.
      if (formato === 0xfffe) formato = b.readUInt16LE(inicio + 24);
    } else if (nome === 'data') {
      if (canais !== 1) throw new Error(`esperado áudio mono: ${caminho}`);
      const fim = Math.min(b.length, inicio + tamanho);
      const n = Math.floor((fim - inicio) / (bits / 8));
      const amostras = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        if (formato === 1 && bits === 16) amostras[i] = b.readInt16LE(inicio + i * 2) / 32768;
        else if (formato === 3 && bits === 32) amostras[i] = b.readFloatLE(inicio + i * 4);
        else throw new Error(`formato ${formato}/${bits} bits não suportado: ${caminho}`);
      }
      return { amostras, taxa };
    }
    p = inicio + tamanho + (tamanho % 2);
  }
  throw new Error(`WAV sem dados: ${caminho}`);
}

/** Fim da fala em ms: último trecho de 10 ms acima do limiar. */
export function fimDaFala({ amostras, taxa }: Audio, limiar = 0.01): number {
  const passo = Math.round(taxa / 100);
  for (let fim = amostras.length; fim > 0; fim -= passo) {
    let soma = 0;
    const inicio = Math.max(0, fim - passo);
    for (let i = inicio; i < fim; i++) soma += amostras[i]! ** 2;
    if (Math.sqrt(soma / (fim - inicio)) > limiar) return (fim / taxa) * 1000;
  }
  return 0;
}
