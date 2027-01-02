// Clique e teclado no Windows (SendInput), chamados direto do TypeScript. Só a bancada usa:
// o app não age até a Fase 3.
import koffi from 'koffi';

const user32 = koffi.load('user32.dll');

const PONTO = koffi.struct('PONTO', { x: 'long', y: 'long' });
const MOUSE = koffi.struct('MOUSE', { dx: 'long', dy: 'long', dados: 'uint32', sinais: 'uint32', tempo: 'uint32', extra: 'uintptr_t' });
const ENTRADA = koffi.struct('ENTRADA', { tipo: 'uint32', mouse: MOUSE });

const TECLADO = koffi.struct('TECLADO', { tecla: 'uint16', codigo: 'uint16', sinais: 'uint32', tempo: 'uint32', extra: 'uintptr_t', sobra: koffi.array('uint8', 8) });
const ENTRADA_TECLADO = koffi.struct('ENTRADA_TECLADO', { tipo: 'uint32', teclado: TECLADO });

const GetForegroundWindow = user32.func('intptr_t GetForegroundWindow()');
const WindowFromPoint = user32.func('intptr_t WindowFromPoint(PONTO ponto)');
const GetAncestor = user32.func('intptr_t GetAncestor(intptr_t janela, uint32 qual)');
const GetSystemMetrics = user32.func('int GetSystemMetrics(int indice)');
const GetCursorPos = user32.func('bool GetCursorPos(_Out_ PONTO *ponto)');
const SetCursorPos = user32.func('bool SetCursorPos(int x, int y)');
const SendInput = user32.func('uint32 SendInput(uint32 quantas, const ENTRADA *entradas, int tamanho)');
const EnviarTeclas = user32.func('uint32 SendInput(uint32 quantas, const ENTRADA_TECLADO *entradas, int tamanho)');
const GetAsyncKeyState = user32.func('int16 GetAsyncKeyState(int tecla)');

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
