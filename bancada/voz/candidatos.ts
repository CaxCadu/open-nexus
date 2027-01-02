import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sherpa from 'sherpa-onnx-node';

export const PASTA_MODELOS = fileURLToPath(new URL('../modelos/', import.meta.url));

export interface Candidato {
  id: string;
  pasta: string;
  /** "fluxo" devolve texto parcial; "repetido" relê tudo o que já foi dito a cada intervalo. */
  modo: 'fluxo' | 'repetido';
}

const nemotron = (bloco: number): Candidato => ({
  id: `nemotron-${bloco}ms`,
  pasta: `sherpa-onnx-nemotron-3.5-asr-streaming-0.6b-${bloco}ms-int8-2026-06-11`,
  modo: 'fluxo',
});

export const CANDIDATOS: Candidato[] = [
  nemotron(160),
  nemotron(320),
  nemotron(560),
  { id: 'fastconformer-pt', pasta: 'sherpa-onnx-nemo-transducer-stt_pt_fastconformer_hybrid_large_pc-int8', modo: 'repetido' },
  { id: 'parakeet-v3', pasta: 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8', modo: 'repetido' },
];

/** Modelo escolhido pelo dono. Licença CC BY-NC 4.0: só uso não comercial. */
export const ESCOLHIDO = 'fastconformer-pt';

/** Uma frase em andamento: recebe áudio e devolve o texto quando há algo novo a ler. */
export interface Escuta {
  receber(amostras: Float32Array, taxa: number): string | null;
  /** Lê o que ainda não foi lido. */
  terminar(): string | null;
}

const INTERVALO_DE_RELEITURA_MS = 300;

export function abrir(candidato: Candidato, threads: number, idioma: string): (parciais: boolean) => Escuta {
  const pasta = join(PASTA_MODELOS, candidato.pasta);
  if (!existsSync(pasta)) throw new Error(`modelo ausente: rode "npm run bancada:preparar" (com "-- --todos" para os que não foram escolhidos)`);
  const arquivo = (parte: string) => {
    const nome = readdirSync(pasta).find((n) => n.startsWith(parte) && n.endsWith('.onnx'));
    if (!nome) throw new Error(`falta ${parte} em ${pasta}`);
    return join(pasta, nome);
  };
  const config = {
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      transducer: { encoder: arquivo('encoder'), decoder: arquivo('decoder'), joiner: arquivo('joiner') },
      tokens: join(pasta, 'tokens.txt'),
      numThreads: threads,
      provider: 'cpu',
      modelType: candidato.modo === 'repetido' ? 'nemo_transducer' : '',
    },
    decodingMethod: 'greedy_search',
  };

  if (candidato.modo === 'fluxo') {
    const motor = new sherpa.OnlineRecognizer(config);
    return () => {
      const fluxo = motor.createStream();
      if (idioma) fluxo.setOption('language', idioma);
      return {
        receber(samples, sampleRate) {
          fluxo.acceptWaveform({ samples, sampleRate });
          if (!motor.isReady(fluxo)) return null;
          while (motor.isReady(fluxo)) motor.decode(fluxo);
          return motor.getResult(fluxo).text;
        },
        terminar: () => null,
      };
    };
  }

  const motor = new sherpa.OfflineRecognizer(config);
  return (parciais) => {
    const partes: Float32Array[] = [];
    let novasMs = 0;
    let taxa = 16000;
    const ler = () => {
      novasMs = 0;
      const tudo = new Float32Array(partes.reduce((n, p) => n + p.length, 0));
      let posicao = 0;
      for (const parte of partes) {
        tudo.set(parte, posicao);
        posicao += parte.length;
      }
      const fluxo = motor.createStream();
      fluxo.acceptWaveform({ samples: tudo, sampleRate: taxa });
      motor.decode(fluxo);
      return motor.getResult(fluxo).text;
    };
    return {
      receber(samples, sampleRate) {
        taxa = sampleRate;
        partes.push(samples);
        novasMs += (samples.length / sampleRate) * 1000;
        return parciais && novasMs >= INTERVALO_DE_RELEITURA_MS ? ler() : null;
      },
      terminar: () => (novasMs > 0 ? ler() : null),
    };
  };
}
