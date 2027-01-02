// O pacote não traz tipos. Aqui fica só o que a bancada usa.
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
  const sherpa: { OnlineRecognizer: typeof OnlineRecognizer; OfflineRecognizer: typeof OfflineRecognizer };
  export default sherpa;
}
