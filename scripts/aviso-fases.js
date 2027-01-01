// Mostra em que fase o projeto está. O Claude Code roda isto ao abrir a sessão
// e coloca a saída no contexto; os demais agentes rodam seguindo o AGENTS.md.
import { readFileSync } from 'node:fs';

const { plano, fases } = JSON.parse(readFileSync(new URL('../docs/fases.json', import.meta.url), 'utf8'));
const atual = fases.find((fase) => fase.estado === 'atual');
const restantes = fases.filter((fase) => fase.estado === 'pendente');

const linhas = [
  'AVISO OBRIGATÓRIO: mostre isto à pessoa na primeira resposta, antes de qualquer trabalho.',
  '',
  `open-nexus está na Fase ${atual.numero} de ${fases.at(-1).numero}: ${atual.nome}`,
  `Entrega: ${atual.entrega}`,
  `Para avançar: ${atual.porta}`,
  '',
  restantes.length ? 'Fases restantes até a final:' : 'Esta é a fase final.',
  ...restantes.map((fase) => `  ${fase.numero}. ${fase.nome}`),
  '',
  `Pedido de fase futura só segue com autorização do dono. Plano completo: ${plano}`,
];

console.log(linhas.join('\n'));
