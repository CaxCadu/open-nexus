import { palavras } from '../texto.ts';

export const TAXA = 16000;

const ANTES_DA_FALA_MS = 500;
const RELER_A_CADA_MS = 300;
/** Reler tudo fica caro em falas longas; a partir daqui o começo é fechado. */
const DIVIDIR_ACIMA_DE_MS = 6000;
const PROCURAR_PAUSA_EM_MS = 3000;

export interface Fala {
  /** Muda a cada frase nova. */
  frase: number;
  /** O que já não deve mudar. */
  estavel: string;
  /** O que ainda pode mudar. */
  provisorio: string;
  terminou: boolean;
}

interface Dependencias {
  /** Diz se há alguém falando, depois de receber o trecho. */
  detectar(trecho: Float32Array): boolean;
  ler(amostras: Float32Array): string;
  agora?(): number;
}

const emMs = (amostras: number) => (amostras / TAXA) * 1000;
const emAmostras = (ms: number) => (ms * TAXA) / 1000;

/** Junta o áudio do microfone em frases e devolve o texto enquanto a pessoa ainda fala. */
export class Frases {
  private audio = new Float32Array(0);
  private falando = false;
  private frase = 0;
  private fechado = '';
  private anterior = '';
  private naoLidas = 0;
  private intervaloMs = RELER_A_CADA_MS;
  private readonly d: Dependencias;

  constructor(dependencias: Dependencias) {
    this.d = dependencias;
  }

  receber(trecho: Float32Array): Fala | null {
    const falandoAgora = this.d.detectar(trecho);
    this.audio = juntar(this.audio, trecho);

    if (!this.falando) {
      if (!falandoAgora) {
        this.audio = this.audio.slice(-emAmostras(ANTES_DA_FALA_MS));
        return null;
      }
      this.falando = true;
      this.frase++;
      this.fechado = '';
      this.anterior = '';
      this.naoLidas = this.audio.length;
      this.intervaloMs = RELER_A_CADA_MS;
    } else {
      this.naoLidas += trecho.length;
    }

    if (!falandoAgora) return this.terminar();
    if (emMs(this.naoLidas) < this.intervaloMs) return null;
    if (emMs(this.audio.length) > DIVIDIR_ACIMA_DE_MS) this.dividir();
    return this.reler();
  }

  /** Fecha a frase em andamento, por exemplo quando o microfone é desligado. */
  terminar(): Fala | null {
    if (!this.falando) return null;
    const texto = unir(this.fechado, this.d.ler(this.audio));
    this.falando = false;
    this.audio = new Float32Array(0);
    return { frase: this.frase, estavel: texto, provisorio: '', terminou: true };
  }

  private reler(): Fala {
    const agora = this.d.agora ?? (() => performance.now());
    const inicio = agora();
    const texto = this.d.ler(this.audio);
    // Em máquina lenta, relê menos vezes em vez de acumular atraso.
    this.intervaloMs = Math.max(RELER_A_CADA_MS, 1.5 * (agora() - inicio));
    this.naoLidas = 0;
    const [estavel, provisorio] = separar(this.anterior, texto);
    this.anterior = texto;
    return { frase: this.frase, estavel: unir(this.fechado, estavel), provisorio, terminou: false };
  }

  /** Corta no ponto mais silencioso do trecho recente e dá o começo por fechado. */
  private dividir(): void {
    const passo = emAmostras(20);
    const fim = this.audio.length - emAmostras(RELER_A_CADA_MS);
    let corte = fim;
    let menor = Infinity;
    for (let i = this.audio.length - emAmostras(PROCURAR_PAUSA_EM_MS); i + passo <= fim; i += passo) {
      let energia = 0;
      for (let j = i; j < i + passo; j++) energia += this.audio[j]! ** 2;
      if (energia < menor) {
        menor = energia;
        corte = i + passo / 2;
      }
    }
    this.fechado = unir(this.fechado, this.d.ler(this.audio.slice(0, corte)));
    this.audio = this.audio.slice(corte);
    this.anterior = '';
  }
}

/** Estável é o começo que duas leituras seguidas entenderam igual. */
export function separar(anterior: string, atual: string): [estavel: string, provisorio: string] {
  const termos = atual.split(/\s+/).filter(Boolean);
  const antes = anterior.split(/\s+/).filter(Boolean);
  let iguais = 0;
  while (iguais < termos.length && iguais < antes.length && palavras(termos[iguais]!).join() === palavras(antes[iguais]!).join()) iguais++;
  return [termos.slice(0, iguais).join(' '), termos.slice(iguais).join(' ')];
}

const unir = (a: string, b: string) => [a, b.trim()].filter(Boolean).join(' ');

export function juntar(...partes: readonly Float32Array[]): Float32Array<ArrayBuffer> {
  const tudo = new Float32Array(partes.reduce((n, parte) => n + parte.length, 0));
  let posicao = 0;
  for (const parte of partes) {
    tudo.set(parte, posicao);
    posicao += parte.length;
  }
  return tudo;
}
