// Processo do olho: mantém pronto um retrato da janela em uso, só enquanto o app está ouvindo.
import type { Elemento, Olho } from '../nucleo/olho/contrato.ts';
import type { DoOlho, ParaOlho } from './mensagens.ts';

const CONFERIR_A_CADA_MS = 250;
const RETRATO_VALE_POR_MS = 2000;
/** Ler ocupa também o programa lido. Em janela lenta, o olho passa a maior parte do tempo parado. */
const DESCANSO_POR_LEITURA = 5;

const avisar = (mensagem: DoOlho) => process.parentPort.postMessage(mensagem);

async function abrirOlho(): Promise<Olho | null> {
  if (process.platform === 'win32') return new (await import('../nucleo/olho/windows.ts')).OlhoDoWindows();
  return null;
}

// A janela do próprio app não interessa: vale a última que a pessoa usou.
const processoDoApp = Number(process.env.OPEN_NEXUS_PROCESSO);
let relogio: NodeJS.Timeout | undefined;
let ultima = 0n;
let quando = 0;
let custoMs = 0;
let numero = 0;

function olhar(olho: Olho, obrigatorio: boolean): void {
  const frente = olho.janelaDaFrente();
  const janela = frente && frente.processo !== processoDoApp ? frente.id : ultima;
  if (janela === 0n) return;
  const idade = performance.now() - quando;
  if (janela === ultima && idade < custoMs * DESCANSO_POR_LEITURA) return;
  if (!obrigatorio && janela === ultima && idade < RETRATO_VALE_POR_MS) return;
  const inicio = performance.now();
  let elementos: Elemento[] = [];
  try {
    elementos = olho.retrato(janela);
  } catch {
    // Janela que fechou ou não deixa ler: melhor ficar sem retrato do que com um velho.
  }
  ultima = janela;
  quando = performance.now();
  custoMs = quando - inicio;
  avisar({ tipo: 'retrato', retrato: { numero: ++numero, elementos, leituraMs: custoMs } });
}

const aberto = abrirOlho();
process.parentPort.on('message', async ({ data }) => {
  const mensagem = data as ParaOlho;
  const olho = await aberto;
  if (!olho) {
    if (mensagem.tipo === 'olhar' && mensagem.ligado) avisar({ tipo: 'falhou', motivo: 'A leitura de tela ainda não existe neste sistema.' });
    return;
  }
  if (mensagem.tipo === 'agora') {
    if (relogio) olhar(olho, true);
    return;
  }
  clearInterval(relogio);
  relogio = undefined;
  if (mensagem.ligado) {
    relogio = setInterval(() => olhar(olho, false), CONFERIR_A_CADA_MS);
    olhar(olho, true);
  }
});
