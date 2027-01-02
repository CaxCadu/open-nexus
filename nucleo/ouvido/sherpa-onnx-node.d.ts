// O pacote não traz tipos. Aqui fica só o que o projeto usa.
declare module 'sherpa-onnx-node' {
  interface Trecho {
    samples: Float32Array;
    sampleRate: number;
  }
  interface Fluxo {
    acceptWaveform(trecho: Trecho): void;
    setOption(chave: string, valor: string): void;
  }
  class OnlineRecognizer {
    constructor(config: object);
    createStream(): Fluxo;
    isReady(fluxo: Fluxo): boolean;
    decode(fluxo: Fluxo): void;
    getResult(fluxo: Fluxo): { text: string };
  }
  class OfflineRecognizer {
    constructor(config: object);
    createStream(): Fluxo;
    decode(fluxo: Fluxo): void;
    getResult(fluxo: Fluxo): { text: string };
  }
  class Vad {
    constructor(config: object, segundosGuardados: number);
    acceptWaveform(amostras: Float32Array): void;
    isEmpty(): boolean;
    isDetected(): boolean;
    pop(): void;
  }
  const sherpa: { OnlineRecognizer: typeof OnlineRecognizer; OfflineRecognizer: typeof OfflineRecognizer; Vad: typeof Vad };
  export default sherpa;
}
