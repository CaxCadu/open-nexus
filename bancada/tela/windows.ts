// Leitura de tela (UI Automation) e clique (SendInput) chamados direto do TypeScript.
import koffi from 'koffi';

const user32 = koffi.load('user32.dll');
const ole32 = koffi.load('ole32.dll');
const oleaut32 = koffi.load('oleaut32.dll');

const PONTO = koffi.struct('PONTO', { x: 'long', y: 'long' });
const RETANGULO = koffi.struct('RETANGULO', { esquerda: 'long', topo: 'long', direita: 'long', base: 'long' });
const MOUSE = koffi.struct('MOUSE', { dx: 'long', dy: 'long', dados: 'uint32', sinais: 'uint32', tempo: 'uint32', extra: 'uintptr_t' });
const ENTRADA = koffi.struct('ENTRADA', { tipo: 'uint32', mouse: MOUSE });

const TECLADO = koffi.struct('TECLADO', { tecla: 'uint16', codigo: 'uint16', sinais: 'uint32', tempo: 'uint32', extra: 'uintptr_t', sobra: koffi.array('uint8', 8) });
const ENTRADA_TECLADO = koffi.struct('ENTRADA_TECLADO', { tipo: 'uint32', teclado: TECLADO });

const SetProcessDpiAwarenessContext = user32.func('bool SetProcessDpiAwarenessContext(intptr_t contexto)');
const GetForegroundWindow = user32.func('intptr_t GetForegroundWindow()');
const WindowFromPoint = user32.func('intptr_t WindowFromPoint(PONTO ponto)');
const GetAncestor = user32.func('intptr_t GetAncestor(intptr_t janela, uint32 qual)');
const GetSystemMetrics = user32.func('int GetSystemMetrics(int indice)');
const GetCursorPos = user32.func('bool GetCursorPos(_Out_ PONTO *ponto)');
const SetCursorPos = user32.func('bool SetCursorPos(int x, int y)');
const SendInput = user32.func('uint32 SendInput(uint32 quantas, const ENTRADA *entradas, int tamanho)');
const EnviarTeclas = user32.func('uint32 SendInput(uint32 quantas, const ENTRADA_TECLADO *entradas, int tamanho)');
const GetAsyncKeyState = user32.func('int16 GetAsyncKeyState(int tecla)');
const CoInitializeEx = ole32.func('int32 CoInitializeEx(void *reservado, uint32 modo)');
const CoCreateInstance = ole32.func('int32 CoCreateInstance(const uint8 *classe, void *externo, uint32 contexto, const uint8 *interface, _Out_ void **saida)');
const SysFreeString = oleaut32.func('void SysFreeString(void *texto)');

type Ponteiro = unknown;

const TAMANHO_PONTEIRO = 8;
const metodo = (assinatura: string) => koffi.proto(assinatura);
const SEM_ARGUMENTO = metodo('uint32 __stdcall M0(void *isto)');
const INTEIRO = metodo('int32 __stdcall M1(void *isto, int32 valor)');
const PONTEIRO = metodo('int32 __stdcall M2(void *isto, void *valor)');
const SAIDA_PONTEIRO = metodo('int32 __stdcall M3(void *isto, _Out_ void **saida)');
const SAIDA_INTEIRO = metodo('int32 __stdcall M4(void *isto, _Out_ int32 *saida)');
const SAIDA_RETANGULO = metodo('int32 __stdcall M5(void *isto, _Out_ RETANGULO *saida)');
const DE_JANELA = metodo('int32 __stdcall M6(void *isto, intptr_t janela, _Out_ void **saida)');
const BUSCAR = metodo('int32 __stdcall M7(void *isto, int32 alcance, void *condicao, void *pedido, _Out_ void **saida)');
const ITEM = metodo('int32 __stdcall M8(void *isto, int32 indice, _Out_ void **saida)');

/** Chama o método na posição dada da tabela de um objeto COM. */
function chamar(objeto: Ponteiro, posicao: number, tipo: ReturnType<typeof metodo>, ...args: unknown[]): number {
  const tabela = koffi.decode(objeto as never, 'void *');
  const funcao = koffi.decode(tabela, posicao * TAMANHO_PONTEIRO, 'void *');
  return koffi.call(funcao, tipo, objeto, ...args);
}

function exigir(codigo: number, acao: string): void {
  if (codigo < 0) throw new Error(`${acao}: 0x${(codigo >>> 0).toString(16)}`);
}

function obter(objeto: Ponteiro, posicao: number, tipo: ReturnType<typeof metodo>, acao: string, ...args: unknown[]): Ponteiro {
  const saida: [Ponteiro] = [null];
  exigir(chamar(objeto, posicao, tipo, ...args, saida), acao);
  return saida[0];
}

const soltar = (objeto: Ponteiro) => chamar(objeto, 2, SEM_ARGUMENTO);

function guid(texto: string): Buffer {
  const [a, b, c, d, e] = texto.split('-') as [string, string, string, string, string];
  const g = Buffer.alloc(16);
  g.writeUInt32LE(parseInt(a, 16), 0);
  g.writeUInt16LE(parseInt(b, 16), 4);
  g.writeUInt16LE(parseInt(c, 16), 6);
  g.write(d + e, 8, 'hex');
  return g;
}

export interface Elemento {
  nome: string;
  tipo: number;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

const PROPRIEDADES = { retangulo: 30001, tipo: 30003, nome: 30005, senha: 30019, foraDaTela: 30022 };
const SUBARVORE = 7;

export class Olho {
  private readonly uia: Ponteiro;
  private readonly pedido: Ponteiro;
  private readonly condicao: Ponteiro;

  constructor() {
    SetProcessDpiAwarenessContext(-4); // coordenadas em pixels reais em qualquer monitor
    exigir(CoInitializeEx(null, 0), 'CoInitializeEx');
    const saida: [Ponteiro] = [null];
    exigir(
      CoCreateInstance(guid('ff48dba4-60ef-4201-aa87-54103eef594e'), null, 1, guid('30cbe57d-d9d0-452a-ab13-7ac5ac4825ee'), saida),
      'CUIAutomation',
    );
    this.uia = saida[0];
    this.condicao = obter(this.uia, 18, SAIDA_PONTEIRO, 'ControlViewCondition');
    this.pedido = obter(this.uia, 20, SAIDA_PONTEIRO, 'CreateCacheRequest');
    for (const p of Object.values(PROPRIEDADES)) exigir(chamar(this.pedido, 3, INTEIRO, p), 'AddProperty');
    exigir(chamar(this.pedido, 11, INTEIRO, 0), 'AutomationElementMode'); // só os dados, sem ligação viva
  }

  /** Todos os elementos visíveis da janela, lidos de uma vez. Campo de senha fica de fora. */
  retrato(janela: number | bigint): Elemento[] {
    // A raiz precisa de ligação viva para permitir a busca; os filhos vêm só com os dados.
    const raiz = obter(this.uia, 6, DE_JANELA, 'ElementFromHandle', janela);
    try {
      const lista = obter(raiz, 8, BUSCAR, 'FindAllBuildCache', SUBARVORE, this.condicao, this.pedido);
      try {
        const total: [number] = [0];
        exigir(chamar(lista, 3, SAIDA_INTEIRO, total), 'Length');
        const elementos: Elemento[] = [];
        for (let i = 0; i < total[0]; i++) {
          const item = obter(lista, 4, ITEM, 'GetElement', i);
          const lido = this.ler(item);
          if (lido) elementos.push(lido);
          soltar(item);
        }
        return elementos;
      } finally {
        soltar(lista);
      }
    } finally {
      soltar(raiz);
    }
  }

  private ler(item: Ponteiro): Elemento | null {
    const n: [number] = [0];
    if (chamar(item, 67, SAIDA_INTEIRO, n) < 0 || n[0]) return null; // IsPassword
    if (chamar(item, 70, SAIDA_INTEIRO, n) < 0 || n[0]) return null; // IsOffscreen
    exigir(chamar(item, 53, SAIDA_INTEIRO, n), 'ControlType');
    const tipo = n[0];
    const texto: [Ponteiro] = [null];
    exigir(chamar(item, 55, SAIDA_PONTEIRO, texto), 'Name');
    const nome = texto[0] ? (koffi.decode(texto[0] as never, 'char16_t', -1) as string) : '';
    if (texto[0]) SysFreeString(texto[0]);
    const r = {} as { esquerda: number; topo: number; direita: number; base: number };
    exigir(chamar(item, 75, SAIDA_RETANGULO, r), 'BoundingRectangle');
    return { nome, tipo, x: r.esquerda, y: r.topo, largura: r.direita - r.esquerda, altura: r.base - r.topo };
  }
}

export const janelaDaFrente = (): number | bigint => GetForegroundWindow();

/**
 * Clica no ponto só se ele ainda pertencer à janela esperada. Devolve false, sem
 * clicar, se outra janela estiver por cima.
 */
export function clicar(x: number, y: number, janela: number | bigint): boolean {
  const RAIZ = 2;
  if (BigInt(GetAncestor(WindowFromPoint({ x, y }), RAIZ)) !== BigInt(janela)) return false;
  const [x0, y0, largura, altura] = [76, 77, 78, 79].map((i) => GetSystemMetrics(i)) as [number, number, number, number];
  const mouse = {
    dx: Math.ceil(((x - x0) * 65536) / largura),
    dy: Math.ceil(((y - y0) * 65536) / altura),
    dados: 0,
    tempo: 0,
    extra: 0,
  };
  const MOVER = 0x0001 | 0x8000 | 0x4000;
  const entradas = [MOVER, MOVER | 0x0002, MOVER | 0x0004].map((sinais) => ({ tipo: 0, mouse: { ...mouse, sinais } }));
  return SendInput(entradas.length, entradas, koffi.sizeof(ENTRADA)) === entradas.length;
}

const ESC = 0x1b;

/** Aperta e solta Esc, só se a janela esperada estiver em uso. */
export function apertarEsc(janela: number | bigint): boolean {
  if (BigInt(GetForegroundWindow()) !== BigInt(janela)) return false;
  const SOLTAR = 0x0002;
  const entradas = [0, SOLTAR].map((sinais) => ({ tipo: 1, teclado: { tecla: ESC, codigo: 0, sinais, tempo: 0, extra: 0, sobra: new Array(8).fill(0) } }));
  return EnviarTeclas(entradas.length, entradas, koffi.sizeof(ENTRADA_TECLADO)) === entradas.length;
}

/** Esc está apertado, ou foi apertado desde a última consulta. */
export const escApertado = (): boolean => GetAsyncKeyState(ESC) !== 0;

export function posicaoDoMouse(): { x: number; y: number } {
  const ponto = {} as { x: number; y: number };
  GetCursorPos(ponto);
  return ponto;
}

export const moverMouse = (x: number, y: number): boolean => SetCursorPos(x, y);
