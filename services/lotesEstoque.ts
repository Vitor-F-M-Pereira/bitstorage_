import { normalizarBusca } from "./buscaInteligente";

/** Um documento existente de `alimentos` representa um lote. Não altera dados antigos. */
export type LoteEstoque = {
  id: string;
  nome?: string;
  categoria?: string;
  categoriaGeral?: string;
  tipoQuantidade?: string;
  quantidade?: number;
  validade?: string;
  origem?: string;
  situacaoLote?: string;
  [campo: string]: any;
};
export type ProdutoAgrupado = {
  id: string;
  chave: string;
  nome: string;
  categoria: string;
  categoriaGeral: string;
  tipoQuantidade: string;
  lotes: LoteEstoque[];
  totalFisico: number;
  totalDisponivel: number;
  totalVencido: number;
  totalSemValidade: number;
  qtdLotesVencidos: number;
  qtdLotesProximos: number;
  proximaValidade: string | null;
};

function quantidade(lote: LoteEstoque): number {
  const n = Number(lote.quantidade || 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Datas inválidas ou faltantes são tratadas como não conferidas, nunca como aptas. */
export function diasAteVencer(texto?: string, hoje: Date = new Date()): number | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto || ""));
  if (!match) return null;
  const [, dia, mes, ano] = match;
  const d = new Date(+ano, +mes - 1, +dia);
  if (d.getFullYear() !== +ano || d.getMonth() !== +mes - 1 || d.getDate() !== +dia) return null;
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((d.getTime() - h.getTime()) / 86400000);
}

export function chaveDeProduto(item: Pick<LoteEstoque, "nome" | "categoria" | "categoriaGeral" | "tipoQuantidade">): string {
  return [item.nome, item.categoriaGeral || "Alimentos", item.categoria, item.tipoQuantidade || "unidades"]
    .map(normalizarBusca).join("|");
}

export function loteDescartado(item: LoteEstoque): boolean {
  return item.situacaoLote === "descartado";
}

export function loteConsumivel(lote: LoteEstoque, hoje: Date = new Date()): boolean {
  const dias = diasAteVencer(lote.validade, hoje);
  return !loteDescartado(lote) && quantidade(lote) > 0 && dias !== null && dias >= 0;
}

/** Agrupa apenas produtos com nome, categoria e unidade equivalentes (sem similaridade fuzzy). */
export function estoqueBaixoAgrupado(p: ProdutoAgrupado): boolean {
  return p.totalDisponivel > 0 && p.totalDisponivel < 10;
}

export function agruparProdutos(lotes: LoteEstoque[], hoje: Date = new Date()): ProdutoAgrupado[] {
  const mapa = new Map<string, ProdutoAgrupado>();
  lotes.forEach((lote) => {
    const chave = chaveDeProduto(lote);
    let p = mapa.get(chave);
    if (!p) {
      p = {
        id: chave, chave, nome: String(lote.nome || "Produto sem nome"),
        categoria: String(lote.categoria || "Outros"),
        categoriaGeral: String(lote.categoriaGeral || "Alimentos"),
        tipoQuantidade: String(lote.tipoQuantidade || "unidades"),
        lotes: [], totalFisico: 0, totalDisponivel: 0, totalVencido: 0,
        totalSemValidade: 0, qtdLotesVencidos: 0, qtdLotesProximos: 0, proximaValidade: null,
      };
      mapa.set(chave, p);
    }
    p.lotes.push(lote);
    if (loteDescartado(lote)) return;
    const qtd = quantidade(lote);
    p.totalFisico += qtd;
    const dias = diasAteVencer(lote.validade, hoje);
    if (dias === null) p.totalSemValidade += qtd;
    else if (dias < 0) { p.totalVencido += qtd; if (qtd > 0) p.qtdLotesVencidos++; }
    else {
      p.totalDisponivel += qtd;
      if (qtd > 0 && dias <= 7) p.qtdLotesProximos++;
      if (qtd > 0 && (!p.proximaValidade || diasAteVencer(p.proximaValidade, hoje)! > dias)) p.proximaValidade = String(lote.validade);
    }
  });
  return Array.from(mapa.values()).map((p) => ({
    ...p,
    totalFisico: Math.round(p.totalFisico * 1000000) / 1000000,
    totalDisponivel: Math.round(p.totalDisponivel * 1000000) / 1000000,
    totalVencido: Math.round(p.totalVencido * 1000000) / 1000000,
    totalSemValidade: Math.round(p.totalSemValidade * 1000000) / 1000000,
    lotes: ordenarLotesFEFO(p.lotes, hoje),
  }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
}

/** Ordena os lotes aptos por vencimento; vencidos/não conferidos/descarte ficam depois. */
export function ordenarLotesFEFO(lotes: LoteEstoque[], hoje: Date = new Date()): LoteEstoque[] {
  return [...lotes].sort((a, b) => {
    const va = loteConsumivel(a, hoje) ? diasAteVencer(a.validade, hoje)! : Number.POSITIVE_INFINITY;
    const vb = loteConsumivel(b, hoje) ? diasAteVencer(b.validade, hoje)! : Number.POSITIVE_INFINITY;
    return va - vb || a.id.localeCompare(b.id);
  });
}

/** Prévia pura: não modifica o estoque. A transação repete a verificação. */
export function simularConsumoFEFO(lotes: LoteEstoque[], pedido: number, hoje: Date = new Date()) {
  if (!Number.isFinite(pedido) || pedido <= 0) throw new Error("Informe uma quantidade maior que zero.");
  const aptos = ordenarLotesFEFO(lotes, hoje).filter((l) => loteConsumivel(l, hoje));
  const disponivel = aptos.reduce((s, l) => s + quantidade(l), 0);
  if (pedido > disponivel + 1e-8) throw new Error(`Estoque disponível insuficiente: ${disponivel}.`);
  let restante = pedido;
  const retiradas: { loteId: string; validade: string; quantidade: number }[] = [];
  for (const lote of aptos) {
    if (restante <= 1e-8) break;
    const usado = Math.min(restante, quantidade(lote));
    retiradas.push({ loteId: lote.id, validade: String(lote.validade), quantidade: Math.round(usado * 1000000) / 1000000 });
    restante = Math.max(0, Math.round((restante - usado) * 1000000) / 1000000);
  }
  return retiradas;
}
