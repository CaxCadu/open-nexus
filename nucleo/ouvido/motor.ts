import { join } from 'node:path';
import sherpa from 'sherpa-onnx-node';
import { DETECTOR_DE_FALA, MODELO_DE_VOZ } from '../modelos.ts';
import { Frases, TAXA } from './frases.ts';

/** Liga o detector de fala e o modelo de voz. Carregar leva alguns segundos. */
export function abrirOuvido(threads: number): () => Frases {
  const noModelo = (arquivo: string) => join(MODELO_DE_VOZ.pasta, arquivo);
  const reconhecedor = new sherpa.OfflineRecognizer({
    featConfig: { sampleRate: TAXA, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: noModelo('encoder.int8.onnx'), decoder: noModelo('decoder.int8.onnx'), joiner: noModelo('joiner.int8.onnx') },
      tokens: noModelo('tokens.txt'),
      numThreads: threads,
      provider: 'cpu',
      modelType: 'nemo_transducer',
    },
    decodingMethod: 'greedy_search',
  });
  const ler = (samples: Float32Array) => {
    const fluxo = reconhecedor.createStream();
    fluxo.acceptWaveform({ samples, sampleRate: TAXA });
    reconhecedor.decode(fluxo);
    return reconhecedor.getResult(fluxo).text;
  };
  ler(new Float32Array(TAXA)); // a primeira leitura é lenta; melhor agora que na primeira frase

  return () => {
    const detector = new sherpa.Vad(
      {
        sileroVad: { model: DETECTOR_DE_FALA.arquivo, threshold: 0.5, minSilenceDuration: 0.6, minSpeechDuration: 0.1, windowSize: 512, maxSpeechDuration: 60 },
        sampleRate: TAXA,
        numThreads: 1,
        provider: 'cpu',
      },
      60,
    );
    return new Frases({
      ler,
      detectar(trecho) {
        detector.acceptWaveform(trecho);
        // Só interessa se há fala agora; os trechos que o detector guarda são descartados.
        while (!detector.isEmpty()) detector.pop();
        return detector.isDetected();
      },
    });
  };
}
