// Leitura de tela no Windows (UI Automation), chamada direto do TypeScript. Só lê.
import koffi from 'koffi';
import { TIPOS_CLICAVEIS, type Elemento, type Janela, type Olho } from './contrato.ts';

const user32 = koffi.load('user32.dll');
const ole32 = koffi.load('ole32.dll');
const oleaut32 = koffi.load('oleaut32.dll');

const RETANGULO = koffi.struct('RETANGULO', { esquerda: 'long', topo: 'long', direita: 'long', base: 'long' });

const SetProcessDpiAwarenessContext = user32.func('bool SetProcessDpiAwarenessContext(intptr_t contexto)');
const GetForegroundWindow = user32.func('intptr_t GetForegroundWindow()');
const GetWindowThreadProcessId = user32.func('uint32 GetWindowThreadProcessId(intptr_t janela, _Out_ uint32 *processo)');
const CoInitializeEx = ole32.func('int32 CoInitializeEx(void *reservado, uint32 modo)');
const CoCreateInstance = ole32.func('int32 CoCreateInstance(const uint8 *classe, void *externo, uint32 contexto, const uint8 *interface, _Out_ void **saida)');
const SysFreeString = oleaut32.func('void SysFreeString(void *texto)');

type Ponteiro = unknown;

const TAMANHO_PONTEIRO = 8;
const metodo = (assinatura: string) => koffi.proto(assinatura);
const SEM_ARGUMENTO = metodo('uint32 __stdcall M0(void *isto)');
const INTEIRO = metodo('int32 __stdcall M1(void *isto, int32 valor)');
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

const PROPRIEDADES = { retangulo: 30001, tipo: 30003, nome: 30005, senha: 30019, foraDaTela: 30022 };
const FILHOS = 2;
/** Espera por um programa que não responde. O padrão do Windows chega a 20 s. */
const LIMITE_POR_CHAMADA_MS = 500;
/** Ao passar disto, o retrato fica só com o que já foi lido, do nível mais alto para o mais fundo. */
const LIMITE_DO_RETRATO_MS = 1000;

export class OlhoDoWindows implements Olho {
  readonly janelaDaFrente = janelaDaFrente;
  private readonly uia: Ponteiro;
  private readonly pedido: Ponteiro;
  private readonly condicao: Ponteiro;

  constructor() {
    SetProcessDpiAwarenessContext(-4); // coordenadas em pixels reais em qualquer monitor
    exigir(CoInitializeEx(null, 0), 'CoInitializeEx');
    const saida: [Ponteiro] = [null];
    exigir(
      CoCreateInstance(guid('e22ad333-b25f-460c-83d0-0581107395c9'), null, 1, guid('34723aff-0c9d-49d0-9896-7ab52df8cd8a'), saida),
      'CUIAutomation8',
    );
    this.uia = saida[0];
    exigir(chamar(this.uia, 61, INTEIRO, LIMITE_POR_CHAMADA_MS), 'ConnectionTimeout');
    exigir(chamar(this.uia, 63, INTEIRO, LIMITE_POR_CHAMADA_MS), 'TransactionTimeout');
    this.condicao = obter(this.uia, 18, SAIDA_PONTEIRO, 'ControlViewCondition');
    this.pedido = obter(this.uia, 20, SAIDA_PONTEIRO, 'CreateCacheRequest');
    for (const p of Object.values(PROPRIEDADES)) exigir(chamar(this.pedido, 3, INTEIRO, p), 'AddProperty');
  }

  /**
   * Elementos visíveis da janela, nível por nível. Pedir a janela toda de uma vez é mais
   * simples, mas não dá para interromper: uma lista longa fora da tela chegou a levar 14 s.
   */
  retrato(janela: bigint): Elemento[] {
    const limite = performance.now() + LIMITE_DO_RETRATO_MS;
    const elementos: Elemento[] = [];
    const fila = [obter(this.uia, 6, DE_JANELA, 'ElementFromHandle', janela)];
    try {
      while (fila.length > 0 && performance.now() < limite) {
        const pai = fila.shift()!;
        try {
          this.lerFilhos(pai, elementos, fila);
        } finally {
          soltar(pai);
        }
      }
    } finally {
      fila.forEach(soltar);
    }
    return elementos;
  }

  private lerFilhos(pai: Ponteiro, elementos: Elemento[], fila: Ponteiro[]): void {
    const saida: [Ponteiro] = [null];
    // Um elemento que sumiu no meio da leitura não invalida o resto.
    if (chamar(pai, 8, BUSCAR, FILHOS, this.condicao, this.pedido, saida) < 0 || !saida[0]) return;
    const lista = saida[0];
    try {
      const total: [number] = [0];
      exigir(chamar(lista, 3, SAIDA_INTEIRO, total), 'Length');
      for (let i = 0; i < total[0]; i++) {
        const item = obter(lista, 4, ITEM, 'GetElement', i);
        const lido = this.ler(item);
        if (lido) {
          elementos.push(lido);
          fila.push(item);
        } else {
          soltar(item); // fora da tela ou senha: o que está dentro também não interessa
        }
      }
    } finally {
      soltar(lista);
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
    return { nome, tipo, clicavel: TIPOS_CLICAVEIS.has(tipo), x: r.esquerda, y: r.topo, largura: r.direita - r.esquerda, altura: r.base - r.topo };
  }
}

export function janelaDaFrente(): Janela | null {
  const id = BigInt(GetForegroundWindow());
  if (id === 0n) return null;
  const processo: [number] = [0];
  GetWindowThreadProcessId(id, processo);
  return { id, processo: processo[0] };
}
