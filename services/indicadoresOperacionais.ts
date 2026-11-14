export type MovimentoIndicador = {
  id?: string;
  tipo?: string;
  nomeProduto?: string;
  quantidade?: number;
  quantidadeCorrigida?: number;
  tipoQuantidade?: string;
  motivoDescarte?: string;
  data?: unknown;
  dadoSimulado?: boolean;
};
export type GrupoUnidade = { unidade: string; entradas: number; consumos: number; descartes: number; lotesDescartados: number; operacoes: number };

export function dataMovimento(valor: unknown): Date | null {
  if (!valor) return null;
  const raw = valor as { toDate?: () => Date; seconds?: number };
  if (typeof raw.toDate === "function") { const d = raw.toDate(); return Number.isFinite(d?.getTime()) ? d : null; }
  if (typeof raw.seconds === "number") return new Date(raw.seconds * 1000);
  if (typeof valor === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
    const [dia, mes, ano] = valor.split("/").map(Number);
    const d = new Date(ano, mes - 1, dia);
    return d.getDate() === dia && d.getMonth() === mes - 1 ? d : null;
  }
  const d = new Date(valor as string | number);
  return Number.isFinite(d.getTime()) ? d : null;
}

/** Não compara kg, litros e unidades e não confunde compras/consumo com descarte. */
export function calcularIndicadores(movimentos: MovimentoIndicador[], ano: number, mes: number) {
  const dados = movimentos.filter((m) => {
    const d = dataMovimento(m.data);
    return d && d.getFullYear() === ano && d.getMonth() + 1 === mes;
  });
  const unidades = new Map<string, GrupoUnidade>();
  const descartesPorNome = new Map<string, { nome: string; quantidade: number; unidade: string }>();
  let registrosSimulados = 0;
  for (const m of dados) {
    if (m.dadoSimulado) registrosSimulados++;
    const qtd = Number(m.tipo === "saida" ? (m.quantidadeCorrigida ?? m.quantidade) : m.quantidade);
    if (!Number.isFinite(qtd) || qtd < 0) continue;
    const unidade = String(m.tipoQuantidade || "unidades").trim().toLowerCase();
    const grupo = unidades.get(unidade) || { unidade, entradas: 0, consumos: 0, descartes: 0, lotesDescartados: 0, operacoes: 0 };
    if (m.tipo === "entrada") grupo.entradas += qtd;
    if (m.tipo === "saida") grupo.consumos += qtd;
    if (m.tipo === "descarte") {
      grupo.descartes += qtd;
      grupo.lotesDescartados += 1;
      const nome = String(m.nomeProduto || "Produto não informado");
      const chave = `${unidade}|${nome.toLowerCase()}`;
      const item = descartesPorNome.get(chave) || { nome, quantidade: 0, unidade };
      item.quantidade += qtd;
      descartesPorNome.set(chave, item);
    }
    grupo.operacoes += 1;
    unidades.set(unidade, grupo);
  }
  return {
    totalRegistros: dados.length,
    registrosSimulados,
    grupos: [...unidades.values()].sort((a, b) => a.unidade.localeCompare(b.unidade)),
    maioresDescartes: [...descartesPorNome.values()].sort((a, b) => a.unidade.localeCompare(b.unidade) || b.quantidade - a.quantidade).slice(0, 8),
    descartesRegistrados: dados.filter((m) => m.tipo === "descarte").length,
  };
}
