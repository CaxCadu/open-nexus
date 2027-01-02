import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Vale a partir de nucleo/ e de dist/, que estão na mesma altura.
export const PASTA_MODELOS = fileURLToPath(new URL('../bancada/modelos/', import.meta.url));

const ORIGEM = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models';
const PACOTE_DE_VOZ = 'sherpa-onnx-nemo-transducer-stt_pt_fastconformer_hybrid_large_pc-int8';

/** Licença CC BY-NC 4.0: só uso não comercial. */
export const MODELO_DE_VOZ = {
  pasta: join(PASTA_MODELOS, PACOTE_DE_VOZ),
  url: `${ORIGEM}/${PACOTE_DE_VOZ}.tar.bz2`,
  sha256: '870714949ac14c5a81a14e9f87f3e5e1bc81b127e23daff40c935de690a91bd2',
};

export const DETECTOR_DE_FALA = {
  arquivo: join(PASTA_MODELOS, 'silero_vad.onnx'),
  url: `${ORIGEM}/silero_vad.onnx`,
  sha256: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6',
};

export const modelosProntos = (): boolean => existsSync(join(MODELO_DE_VOZ.pasta, 'tokens.txt')) && existsSync(DETECTOR_DE_FALA.arquivo);
