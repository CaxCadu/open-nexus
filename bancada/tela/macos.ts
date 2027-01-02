// Leitura de tela (AXUIElement) e entrada (CGEvent) chamados direto do TypeScript.
// Este arquivo só deve ser carregado no macOS.
import koffi from 'koffi';

if (process.platform !== 'darwin') throw new Error('a bancada macOS só roda no macOS');

const applicationServices = koffi.load('/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices');
const coreGraphics = koffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
const coreFoundation = koffi.load('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation');

const PONTO = koffi.struct('PontoMacOS', { x: 'double', y: 'double' });
const TAMANHO = koffi.struct('TamanhoMacOS', { largura: 'double', altura: 'double' });

type Ponteiro = unknown;

const AXUIElementCreateSystemWide = applicationServices.func('void * AXUIElementCreateSystemWide()');
const AXIsProcessTrusted = applicationServices.func('bool AXIsProcessTrusted()');
const AXUIElementCopyAttributeValue = applicationServices.func('int AXUIElementCopyAttributeValue(void *elemento, void *atributo, _Out_ void **valor)');
const AXUIElementCopyElementAtPosition = applicationServices.func('int AXUIElementCopyElementAtPosition(void *elemento, float x, float y, _Out_ void **valor)');
const AXUIElementGetPid = applicationServices.func('int AXUIElementGetPid(void *elemento, _Out_ int *pid)');
const AXValueGetPonto = applicationServices.func('bool AXValueGetValue(void *valor, int tipo, _Out_ PontoMacOS *destino)');
const AXValueGetTamanho = applicationServices.func('bool AXValueGetValue(void *valor, int tipo, _Out_ TamanhoMacOS *destino)');
const CGEventCreateMouseEvent = coreGraphics.func('void * CGEventCreateMouseEvent(void *fonte, int tipo, PontoMacOS ponto, int botao)');
const CGEventCreateKeyboardEvent = coreGraphics.func('void * CGEventCreateKeyboardEvent(void *fonte, uint16_t tecla, bool pressionada)');
const CGEventPost = coreGraphics.func('void CGEventPost(int tap, void *evento)');
const CGEventSourceKeyState = coreGraphics.func('bool CGEventSourceKeyState(int estado, uint16_t tecla)');
const CGEventCreate = coreGraphics.func('void * CGEventCreate(void *fonte)');
const CGEventGetLocation = coreGraphics.func('PontoMacOS CGEventGetLocation(void *evento)');
const CGWarpMouseCursorPosition = coreGraphics.func('int CGWarpMouseCursorPosition(PontoMacOS ponto)');
const CFArrayGetCount = coreFoundation.func('long CFArrayGetCount(void *array)');
const CFArrayGetValueAtIndex = coreFoundation.func('void * CFArrayGetValueAtIndex(void *array, long indice)');
const CFBooleanGetValue = coreFoundation.func('bool CFBooleanGetValue(void *valor)');
const CFRelease = coreFoundation.func('void CFRelease(void *valor)');
const CFEqual = coreFoundation.func('bool CFEqual(void *a, void *b)');
const CFStringCreateWithCString = coreFoundation.func('void * CFStringCreateWithCString(void *allocator, const char *texto, uint32_t codificacao)');
const CFStringGetCString = coreFoundation.func('bool CFStringGetCString(void *texto, char *buffer, long tamanho, uint32_t codificacao)');

const KAX_FOCUSED_APPLICATION = 'AXFocusedApplication';
const KAX_FOCUSED_WINDOW = 'AXFocusedWindow';
const KAX_CHILDREN = 'AXChildren';
const KAX_ROLE = 'AXRole';
const KAX_TITLE = 'AXTitle';
const KAX_POSITION = 'AXPosition';
const KAX_SIZE = 'AXSize';
const KAX_HIDDEN = 'AXHidden';
const KAX_SECURE_TEXT_FIELD = 'AXSecureTextField';
const KAX_VALUE_CGPOINT = 1;
const KAX_VALUE_CGSIZE = 2;
const UTF8 = 0x08000100;
const ESC = 53;
const MOUSE_DOWN = 1;
const MOUSE_UP = 2;
const HID_EVENT_TAP = 0;

function exigir(codigo: number, acao: string): void {
  if (codigo !== 0) throw new Error(`${acao}: 0x${(codigo >>> 0).toString(16)}`);
}

function atributo(elemento: Ponteiro, nome: string): Ponteiro | null {
  const valor: [Ponteiro] = [null];
  const chave = CFStringCreateWithCString(null, nome, UTF8);
  if (!chave) throw new Error('não foi possível criar atributo AX');
  let codigo: number;
  try {
    codigo = AXUIElementCopyAttributeValue(elemento, chave, valor);
  } finally {
    liberar(chave);
  }
  // Alguns elementos não expõem título, posição, tamanho ou filhos. Isso é
  // ausência normal de atributo, não falha de permissão.
  if (codigo === -25205 || codigo === -25212) return null;
  exigir(codigo, `AX ${nome}`);
  return valor[0] ?? null;
}

function texto(valor: Ponteiro | null): string {
  if (!valor) return '';
  const buffer = Buffer.alloc(4096);
  return CFStringGetCString(valor, buffer, buffer.length, UTF8) ? buffer.toString('utf8').replace(/\0.*$/s, '') : '';
}

function ponto(valor: Ponteiro | null): { x: number; y: number } | null {
  if (!valor) return null;
  const destino = { x: 0, y: 0 };
  return AXValueGetPonto(valor, KAX_VALUE_CGPOINT, destino) ? destino : null;
}

function tamanho(valor: Ponteiro | null): { largura: number; altura: number } | null {
  if (!valor) return null;
  const destino = { largura: 0, altura: 0 };
  return AXValueGetTamanho(valor, KAX_VALUE_CGSIZE, destino) ? destino : null;
}

function liberar(valor: Ponteiro | null): void {
  if (valor) CFRelease(valor);
}

function lerAtributo<T>(elemento: Ponteiro, nome: string, converter: (valor: Ponteiro | null) => T): T {
  const valor = atributo(elemento, nome);
  try {
    return converter(valor);
  } finally {
    liberar(valor);
  }
}

export interface Elemento {
  nome: string;
  tipo: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Janela {
  readonly janela: Ponteiro;
  readonly pid: number;
  readonly titulo: string;
  readonly x: number;
  readonly y: number;
  readonly largura: number;
  readonly altura: number;
}

function janelaFocada(): Janela | null {
  if (!AXIsProcessTrusted()) throw new Error('Permita Acessibilidade para o aplicativo que executa o Node em Ajustes do Sistema → Privacidade e Segurança.');
  const sistema = AXUIElementCreateSystemWide();
  let aplicativo: Ponteiro = null;
  let janela: Ponteiro = null;
  try {
    aplicativo = atributo(sistema, KAX_FOCUSED_APPLICATION);
    if (!aplicativo) return null;
    janela = atributo(aplicativo, KAX_FOCUSED_WINDOW);
    if (!janela) return null;
    const pid: [number] = [0];
    exigir(AXUIElementGetPid(aplicativo, pid), 'AX pid');
    const posicao = lerAtributo(janela, KAX_POSITION, ponto);
    const dimensoes = lerAtributo(janela, KAX_SIZE, tamanho);
    const resultado = {
      janela,
      pid: pid[0],
      titulo: lerAtributo(janela, KAX_TITLE, texto),
      x: posicao?.x ?? 0,
      y: posicao?.y ?? 0,
      largura: dimensoes?.largura ?? 0,
      altura: dimensoes?.altura ?? 0,
    };
    janela = null;
    return resultado;
  } finally {
    liberar(janela);
    liberar(aplicativo);
    liberar(sistema);
  }
}

function mesmaJanela(a: Janela, b: Janela): boolean {
  return a.pid === b.pid && CFEqual(a.janela, b.janela);
}

function ler(elemento: Ponteiro): Elemento | null {
  const tipo = atributo(elemento, KAX_ROLE);
  if (!tipo) return null;
  try {
    const nomeTipo = texto(tipo);
    if (nomeTipo === KAX_SECURE_TEXT_FIELD || lerAtributo(elemento, 'AXSubrole', texto) === KAX_SECURE_TEXT_FIELD) return null;
    const escondido = atributo(elemento, KAX_HIDDEN);
    if (escondido) {
      const estaEscondido = CFBooleanGetValue(escondido);
      liberar(escondido);
      if (estaEscondido) return null;
    }
    const posicao = lerAtributo(elemento, KAX_POSITION, ponto);
    const dimensoes = lerAtributo(elemento, KAX_SIZE, tamanho);
    if (!posicao || !dimensoes || dimensoes.largura <= 0 || dimensoes.altura <= 0) return null;
    return { nome: lerAtributo(elemento, KAX_TITLE, texto), tipo: nomeTipo, x: posicao.x, y: posicao.y, largura: dimensoes.largura, altura: dimensoes.altura };
  } finally {
    liberar(tipo);
  }
}

function percorrer(elemento: Ponteiro, saida: Elemento[]): void {
  const lido = ler(elemento);
  if (lido) saida.push(lido);
  const filhos = atributo(elemento, KAX_CHILDREN);
  if (!filhos) return;
  try {
    const total = CFArrayGetCount(filhos);
    for (let i = 0; i < total; i++) percorrer(CFArrayGetValueAtIndex(filhos, i), saida);
  } finally {
    liberar(filhos);
  }
}

export class Olho {
  retrato(janela: Janela): Elemento[] {
    const elementos: Elemento[] = [];
    percorrer(janela.janela, elementos);
    return elementos;
  }
}

export const janelaDaFrente = (): Janela | null => janelaFocada();
export const liberarJanela = (janela: Janela): void => liberar(janela.janela);

function estaEmFoco(esperada: Janela): boolean {
  const atual = janelaFocada();
  if (!atual) return false;
  try {
    return mesmaJanela(atual, esperada);
  } finally {
    liberarJanela(atual);
  }
}

function janelaNoPonto(x: number, y: number, esperada: Janela): boolean {
  const sistema = AXUIElementCreateSystemWide();
  const alvo: [Ponteiro] = [null];
  try {
    if (AXUIElementCopyElementAtPosition(sistema, x, y, alvo) !== 0 || !alvo[0]) return false;
    return lerAtributo(alvo[0], 'AXWindow', (janela) => !!janela && CFEqual(janela, esperada.janela));
  } finally {
    liberar(alvo[0]);
    liberar(sistema);
  }
}

export function clicar(x: number, y: number, esperada: Janela): boolean {
  if (!janelaNoPonto(x, y, esperada) || !estaEmFoco(esperada)) return false;
  const evento = CGEventCreateMouseEvent(null, MOUSE_DOWN, { x, y }, 0);
  const soltura = CGEventCreateMouseEvent(null, MOUSE_UP, { x, y }, 0);
  if (!evento || !soltura) {
    liberar(evento);
    liberar(soltura);
    return false;
  }
  try {
    CGEventPost(HID_EVENT_TAP, evento);
    CGEventPost(HID_EVENT_TAP, soltura);
    return true;
  } finally {
    liberar(evento);
    liberar(soltura);
  }
}

export async function apertarEsc(esperada: Janela): Promise<boolean> {
  if (!estaEmFoco(esperada)) return false;
  const baixo = CGEventCreateKeyboardEvent(null, ESC, true);
  const cima = CGEventCreateKeyboardEvent(null, ESC, false);
  if (!baixo || !cima) {
    liberar(baixo);
    liberar(cima);
    return false;
  }
  try {
    CGEventPost(HID_EVENT_TAP, baixo);
    await new Promise((seguir) => setTimeout(seguir, 20));
    CGEventPost(HID_EVENT_TAP, cima);
    return true;
  } finally {
    liberar(baixo);
    liberar(cima);
  }
}

export const escApertado = (): boolean => CGEventSourceKeyState(0, ESC);

export function posicaoDoMouse(): { x: number; y: number } {
  const evento = CGEventCreate(null);
  if (!evento) throw new Error('CGEventCreate não criou um evento');
  try {
    return CGEventGetLocation(evento);
  } finally {
    liberar(evento);
  }
}

export const moverMouse = (x: number, y: number): boolean => CGWarpMouseCursorPosition({ x, y }) === 0;
