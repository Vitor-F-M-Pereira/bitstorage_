/** Rankings do estoque agrupado. Não compara kg, litros e unidades entre si. */
import { normalizarBusca } from "./buscaInteligente";
import type { ProdutoAgrupado } from "./lotesEstoque";

export type DirecaoRanking = "maiores" | "menores" | "ambos";
export type RankingGrupo = {
  unidade: string;
  maiores: { nome: string; quantidade: number }[];
  menores: { nome: string; quantidade: number }[];
};

export function detectarRanking(pergunta: string): { direcao: DirecaoRanking; limite: number } | null {
  const q = normalizarBusca(pergunta);
  // Não confundir ranking de quantidades com validade ou lote que vence primeiro.
  if (/\b(vence|vencem|vencer|vencimento|validade|data|prazo)\b/.test(q) && !/\bquantidade|estoque\b/.test(q)) return null;
  const alto = /\b(maior(?:es)?|mais\s+(?:quantidade|estoque|temos|abundantes)|mais\s+(?:tem|temos)|mais\s+disponivel|mais\s+disponiveis|mais\s+estocado|mais\s+estocados|mais\s+temos)\b/.test(q);
  const baixo = /\b(menor(?:es)?|menos\s+(?:quantidade|estoque|temos|disponivel|disponiveis)|menos\s+(?:tem|temos)|mais\s+escasso|mais\s+escassos|menos\s+estocado|menos\s+estocados)\b/.test(q);
  if (!alto && !baixo) return null;
  if (!/\b(quantidade|quantidades|estoque|produto|produtos|alimento|alimentos|item|itens|temos|tem|disponivel|disponiveis|despensa|saldos?)\b/.test(q)) return null;
  const n = /\b(?:top|primeiros?|primeiras?|somente|so|apenas|os|as)\s+(\d{1,2})\b/.exec(q)?.[1];
  return { direcao: alto && baixo ? "ambos" : alto ? "maiores" : "menores", limite: Math.max(1, Math.min(Number(n) || 3, 6)) };
}

export function calcularRanking(produtos: ProdutoAgrupado[], limite = 3): RankingGrupo[] {
  const grupos = new Map<string, { nome: string; quantidade: number }[]>();
  for (const p of produtos) {
    // Produtos zerados não participam do ranking de saldo disponível.
    if (!Number.isFinite(p.totalDisponivel) || p.totalDisponivel <= 0) continue;
    const unidade = normalizarBusca(p.tipoQuantidade || "unidades") || "unidades";
    const arr = grupos.get(unidade) || [];
    arr.push({ nome: p.nome, quantidade: p.totalDisponivel });
    grupos.set(unidade, arr);
  }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b, "pt-BR")).map(([unidade, itens]) => {
    const ordenados = itens.sort((a, b) => a.quantidade - b.quantidade || a.nome.localeCompare(b.nome, "pt-BR"));
    return { unidade, menores: ordenados.slice(0, limite), maiores: [...ordenados].reverse().slice(0, limite) };
  });
}

export function responderRanking(pergunta: string, produtos: ProdutoAgrupado[]): string | null {
  const intencao = detectarRanking(pergunta);
  if (!intencao) return null;
  const q = normalizarBusca(pergunta);
  const unidadePedido = /\b(kg|quilo|quilos|kilo|kilos)\b/.test(q) ? "kg" :
    /\b(litro|litros|l)\b/.test(q) ? "litros" :
    /\b(unidade|unidades)\b/.test(q) ? "unidades" : null;
  const grupos = calcularRanking(produtos, intencao.limite)
    .filter((g) => !unidadePedido || g.unidade === unidadePedido);
  if (!grupos.length) return "Não encontrei produtos com saldo disponível para comparar neste momento.";
  const formato = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const linhas: string[] = [intencao.direcao === "ambos" ? "Separei os maiores e menores saldos disponíveis:" :
    intencao.direcao === "maiores" ? "Estes são os maiores saldos disponíveis:" : "Estes são os menores saldos disponíveis:"];
  for (const g of grupos) {
    linhas.push(`\nEm ${g.unidade}:`);
    const listar = (itens: typeof g.menores) => itens.map((i) => `• ${i.nome}: ${formato(i.quantidade)} ${g.unidade}`).join("\n");
    if (intencao.direcao !== "menores") linhas.push(intencao.direcao === "ambos" ? `Maiores:\n${listar(g.maiores)}` : listar(g.maiores));
    if (intencao.direcao !== "maiores") linhas.push(intencao.direcao === "ambos" ? `Menores:\n${listar(g.menores)}` : listar(g.menores));
  }
  if (grupos.length > 1) linhas.push("\nSeparei por unidade porque não faz sentido comparar quilos com litros ou unidades.");
  linhas.push("Considerei apenas os lotes aptos para uso, sem incluir vencidos.");
  return linhas.join("\n");
}
