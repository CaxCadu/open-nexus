// Roda na thread de áudio: junta 20 ms e entrega.
declare const registerProcessor: (nome: string, classe: unknown) => void;
declare const AudioWorkletProcessor: { new (): { readonly port: MessagePort } };

const AMOSTRAS = 320;

class Microfone extends AudioWorkletProcessor {
  private trecho = new Float32Array(AMOSTRAS);
  private usadas = 0;

  process([entrada]: Float32Array[][]): boolean {
    for (const amostra of entrada?.[0] ?? []) {
      this.trecho[this.usadas++] = amostra;
      if (this.usadas === AMOSTRAS) {
        this.port.postMessage(this.trecho, [this.trecho.buffer]);
        this.trecho = new Float32Array(AMOSTRAS);
        this.usadas = 0;
      }
    }
    return true;
  }
}

registerProcessor('microfone', Microfone);
