import { app, BrowserWindow, ipcMain, MessageChannelMain, screen, session, systemPreferences, utilityProcess, type UtilityProcess, type WebContents } from 'electron';
import { fileURLToPath } from 'node:url';
import { modelosProntos } from '../nucleo/modelos.ts';
import { TIPOS_CLICAVEIS, type Elemento, type Retrato } from '../nucleo/olho/contrato.ts';
import type { Fala } from '../nucleo/ouvido/frases.ts';
import { acharCitado } from '../nucleo/sincronia/citado.ts';
import { prepararEnsaio } from './ensaio.ts';
import type { DoOlho, DoOuvido, ParaOlho, Situacao } from './mensagens.ts';

const aqui = (arquivo: string) => fileURLToPath(new URL(arquivo, import.meta.url));
const LARGURA = 560;
const ALTURA = 116;
const MARGEM = 24;
const FRASE_FICA_NA_BARRA_MS = 4000;

const ensaio = prepararEnsaio();
let barra: BrowserWindow;
let destaque: BrowserWindow;
let ouvido: UtilityProcess | null = null;
let ouvidoPronto = false;
let olho: UtilityProcess | null = null;
let querOuvir = false;
let saindo = false;
let retrato: Retrato | null = null;
let limpeza: NodeJS.Timeout | undefined;
const situacao: Situacao = { estado: 'parado', aviso: '', fala: null, citado: null };

function mostrar(mudanca: Partial<Situacao>): void {
  Object.assign(situacao, mudanca);
  if (!barra.isDestroyed()) barra.webContents.send('situacao', situacao);
}

function marcar(elemento: Elemento | null): void {
  if (destaque.isDestroyed()) return;
  if (!elemento) {
    destaque.hide();
    return;
  }
  const reais = { x: elemento.x - 4, y: elemento.y - 4, width: elemento.largura + 8, height: elemento.altura + 8 };
  destaque.setBounds(process.platform === 'win32' ? screen.screenToDipRect(null, reais) : reais);
  destaque.showInactive();
}

/** Junta a fala com o último retrato. Roda quando qualquer um dos dois muda. */
function sincronizar(): void {
  const { fala } = situacao;
  const elemento = fala && retrato ? acharCitado(`${fala.estavel} ${fala.provisorio}`, retrato.elementos) : null;
  mostrar({ citado: elemento && { nome: elemento.nome, tipo: TIPOS_CLICAVEIS.get(elemento.tipo) ?? 'texto' } });
  marcar(elemento);
}

function ouvirFala(fala: Fala | null): void {
  clearTimeout(limpeza);
  if (fala?.terminou) limpeza = setTimeout(() => ouvirFala(null), FRASE_FICA_NA_BARRA_MS);
  situacao.fala = fala;
  sincronizar();
}

function ligarMicrofone(): void {
  const { port1, port2 } = new MessageChannelMain();
  ouvido!.postMessage(null, [port1]);
  mostrar({ estado: 'ouvindo' });
  barra.webContents.postMessage('microfone', null, [port2]);
}

function abrirOuvido(): void {
  const processo = utilityProcess.fork(aqui('ouvido.js'), [], { serviceName: 'open-nexus ouvido' });
  ouvido = processo;
  processo.on('message', (mensagem: DoOuvido) => {
    if (mensagem.tipo === 'pronto') {
      ouvidoPronto = true;
      if (querOuvir) ligarMicrofone();
    } else if (!querOuvir) {
      // Resto de uma frase de antes de desligar.
    } else if (mensagem.tipo === 'comecou') {
      olho?.postMessage({ tipo: 'agora' } satisfies ParaOlho);
    } else {
      ensaio?.fala(mensagem.fala, mensagem.atrasoMs);
      ouvirFala(mensagem.fala);
    }
  });
  processo.on('exit', () => {
    ouvido = null;
    ouvidoPronto = false;
    if (!saindo) desligar('erro', 'O reconhecimento de voz parou. Clique para tentar de novo.');
  });
}

function abrirOlho(): void {
  const processo = utilityProcess.fork(aqui('olho.js'), [], { serviceName: 'open-nexus olho', env: { ...process.env, OPEN_NEXUS_PROCESSO: String(process.pid) } });
  olho = processo;
  processo.on('message', (mensagem: DoOlho) => {
    if (!querOuvir) return;
    if (mensagem.tipo === 'falhou') {
      mostrar({ aviso: mensagem.motivo });
      return;
    }
    ensaio?.retrato(mensagem.retrato);
    retrato = mensagem.retrato;
    sincronizar();
  });
  processo.on('exit', () => {
    olho = null;
    retrato = null;
    if (saindo || !querOuvir) return;
    marcar(null);
    mostrar({ citado: null, aviso: 'A leitura de tela parou. Desligue e ligue o microfone para voltar.' });
  });
}

async function ligar(): Promise<void> {
  if (!modelosProntos()) {
    mostrar({ estado: 'erro', aviso: 'Falta o modelo de voz. Rode "npm run app:preparar" e tente de novo.' });
    return;
  }
  querOuvir = true;
  mostrar({ estado: 'preparando', aviso: '', fala: null, citado: null });
  if (process.platform === 'darwin' && !(await systemPreferences.askForMediaAccess('microphone'))) {
    desligar('erro', 'O macOS não liberou o microfone. Veja Ajustes do Sistema → Privacidade e Segurança → Microfone.');
    return;
  }
  if (!querOuvir) return; // desligou enquanto o sistema perguntava
  if (!olho) abrirOlho();
  olho!.postMessage({ tipo: 'olhar', ligado: true } satisfies ParaOlho);
  if (!ouvido) abrirOuvido();
  else if (ouvidoPronto) ligarMicrofone();
}

function desligar(estado: 'parado' | 'erro' = 'parado', aviso = ''): void {
  querOuvir = false;
  retrato = null;
  clearTimeout(limpeza);
  olho?.postMessage({ tipo: 'olhar', ligado: false } satisfies ParaOlho);
  marcar(null);
  mostrar({ estado, aviso, fala: null, citado: null });
}

function criarJanelas(): void {
  const { workArea } = screen.getPrimaryDisplay();
  const comum = { frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false, hasShadow: false, skipTaskbar: true, focusable: false, show: false };
  const web = { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false };
  barra = new BrowserWindow({
    ...comum,
    title: 'open-nexus',
    width: LARGURA,
    height: ALTURA,
    x: Math.round(workArea.x + (workArea.width - LARGURA) / 2),
    y: workArea.y + workArea.height - ALTURA - MARGEM,
    webPreferences: { ...web, preload: aqui('ponte.cjs') },
  });
  destaque = new BrowserWindow({ ...comum, title: 'open-nexus destaque', width: 10, height: 10, webPreferences: web });
  destaque.setIgnoreMouseEvents(true);
  for (const janela of [barra, destaque]) {
    janela.setAlwaysOnTop(true, 'screen-saver');
    janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    janela.webContents.on('will-navigate', (evento) => evento.preventDefault());
  }
  barra.once('ready-to-show', () => barra.showInactive());
  barra.on('closed', () => app.quit());
  void destaque.loadFile(aqui('destaque.html'));
  void barra.loadFile(aqui('barra.html'));
}

/** A única permissão que existe é a do microfone, e só para a barra. */
function limitarPermissoes(): void {
  const daBarra = (pagina: WebContents | null, permissao: string) => permissao === 'media' && pagina === barra.webContents;
  session.defaultSession.setPermissionCheckHandler((pagina, permissao) => daBarra(pagina, permissao));
  session.defaultSession.setPermissionRequestHandler((pagina, permissao, responder, detalhes) => {
    const comVideo = 'mediaTypes' in detalhes && detalhes.mediaTypes?.includes('video');
    responder(daBarra(pagina, permissao) && !comVideo);
  });
}

ipcMain.on('alternar', () => {
  if (querOuvir) desligar();
  else void ligar();
});
ipcMain.on('sair', () => app.quit());
ipcMain.on('sem-microfone', () => desligar('erro', 'Não consegui abrir o microfone. Confira se ele está ligado e liberado no sistema.'));
ipcMain.on('pronta', () => {
  mostrar({});
  if (ensaio) {
    ensaio.comecar(() => {
      desligar();
      setTimeout(() => void ligar(), 1000);
    });
    void ligar();
  }
});
app.on('before-quit', () => {
  saindo = true;
});

if (!ensaio && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void app.whenReady().then(() => {
    limitarPermissoes();
    criarJanelas();
  });
}
