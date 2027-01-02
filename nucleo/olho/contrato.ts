export interface Elemento {
  nome: string;
  tipo: number;
  clicavel: boolean;
  /** Em pixels reais da tela. */
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Janela {
  id: bigint;
  processo: number;
}

/** O que cada sistema precisa oferecer. Um olho só lê: agir é da mão, que chega na Fase 3. */
export interface Olho {
  janelaDaFrente(): Janela | null;
  /** Elementos visíveis da janela, sem campos de senha. */
  retrato(janela: bigint): Elemento[];
}

/** Retrato numerado, para saber de qual tela uma decisão saiu. */
export interface Retrato {
  numero: number;
  elementos: Elemento[];
  leituraMs: number;
}

/** Tipos de controle da UI Automation em que faz sentido clicar, com o nome mostrado na barra. */
export const TIPOS_CLICAVEIS = new Map([
  [50000, 'botão'],
  [50002, 'caixa de seleção'],
  [50003, 'lista de opções'],
  [50004, 'campo'],
  [50005, 'link'],
  [50007, 'item'],
  [50011, 'item de menu'],
  [50013, 'opção'],
  [50019, 'aba'],
  [50024, 'item'],
  [50031, 'botão'],
]);
