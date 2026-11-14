import { agruparProdutos, diasAteVencer, loteDescartado, type LoteEstoque } from "./lotesEstoque";

export type AvisoOperacional = {
  id: string;
  titulo: string;
  descricao: string;
  categoria: "vencido" | "hoje" | "vencendo" | "baixo" | "zerado" | "pendente";
  rota: "/avisos" | "/estoque" | "/solicitacoes_doacao";
};

/** Apenas eventos calculados a partir de dados existentes. Não envia notificações push nem grava Firestore. */
export function calcularAvisosOperacionais(lotes: LoteEstoque[], hoje = new Date(), pendentes?: number): AvisoOperacional[] {
  const saida: AvisoOperacional[] = [];
  const grupos = agruparProdutos(lotes, hoje);
  for (const p of grupos) {
    const ativos = p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade || 0) > 0);
    const vencidos = ativos.filter((l) => { const d = diasAteVencer(l.validade, hoje); return d !== null && d < 0; });
    const hojeVencem = ativos.filter((l) => diasAteVencer(l.validade, hoje) === 0);
    const emBreve = ativos.filter((l) => { const d = diasAteVencer(l.validade, hoje); return d !== null && d > 0 && d <= 7; });
    if (vencidos.length) saida.push({ id: `vencido-${p.chave}`, titulo: `${p.nome}: ${vencidos.length} lote(s) vencido(s)`, descricao: "Separe os lotes vencidos. Eles não entram no saldo disponível.", categoria: "vencido", rota: "/avisos" });
    if (hojeVencem.length) saida.push({ id: `hoje-${p.chave}`, titulo: `${p.nome}: vence hoje`, descricao: `${hojeVencem.length} lote(s) com validade de hoje. Confira as condições antes de usar.`, categoria: "hoje", rota: "/estoque" });
    if (emBreve.length) saida.push({ id: `proximos-${p.chave}`, titulo: `${p.nome}: vence nos próximos 7 dias`, descricao: `${emBreve.length} lote(s) precisam de atenção.`, categoria: "vencendo", rota: "/avisos" });
    if (p.totalDisponivel > 0 && p.totalDisponivel < 10) saida.push({ id: `baixo-${p.chave}`, titulo: `${p.nome}: estoque baixo`, descricao: `Disponível: ${p.totalDisponivel} ${p.tipoQuantidade}.`, categoria: "baixo", rota: "/estoque" });
    if (p.totalFisico <= 0 && p.lotes.some((l) => !loteDescartado(l))) saida.push({ id: `zerado-${p.chave}`, titulo: `${p.nome}: sem estoque`, descricao: "Produto sem unidades registradas na despensa.", categoria: "zerado", rota: "/estoque" });
  }
  if (typeof pendentes === "number" && pendentes > 0) saida.push({ id: "doacoes-pendentes", titulo: `${pendentes} solicitação(ões) de doação pendente(s)`, descricao: "Avalie e responda às solicitações enviadas pelos doadores.", categoria: "pendente", rota: "/solicitacoes_doacao" });
  const prioridade: Record<AvisoOperacional["categoria"], number> = { vencido: 0, hoje: 1, pendente: 2, vencendo: 3, zerado: 4, baixo: 5 };
  return saida.sort((a, b) => prioridade[a.categoria] - prioridade[b.categoria] || a.titulo.localeCompare(b.titulo, "pt-BR"));
}
