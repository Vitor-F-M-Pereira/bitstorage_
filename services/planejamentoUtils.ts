import { normalizarBusca } from "./buscaInteligente";

export const diasSemana = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

export function segundaDaSemana(data: Date): Date {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function dataISOlocal(data: Date): string {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

export type IngredientePlano = { nome: string; quantidade: number | null; unidade: string };
/** Uma linha = Produto ou Produto;Quantidade;Unidade, ex: Arroz;2;kg */
export function analisarIngredientes(texto: string): IngredientePlano[] {
  return texto.split(/\r?\n/).map((linha) => {
    const [nome, quantidade, unidade] = linha.split(";").map((s) => s?.trim() || "");
    const quantidadeNormalizada = quantidade ? Number(quantidade.replace(",", ".")) : null;
    return { nome, quantidade: quantidadeNormalizada, unidade: (unidade || "").toLowerCase() };
  }).filter((i) => !!i.nome);
}

export type ItemDeEstoque = { nome?: string; quantidade?: number; tipoQuantidade?: string; categoriaGeral?: string; validade?: string };
export function verificarIngrediente(ingrediente: IngredientePlano, estoque: ItemDeEstoque[]) {
  const chave = normalizarBusca(ingrediente.nome);
  const iguais = estoque.filter((item) => normalizarBusca(item.nome) === chave && Number(item.quantidade || 0) > 0);
  const dataConferida = (item: ItemDeEstoque) => {
    const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(item.validade || ""));
    if (!partes) return null;
    const validade = new Date(+partes[3], +partes[2]-1, +partes[1]);
    if (validade.getDate() !== +partes[1] || validade.getMonth() !== +partes[2]-1) return null;
    const hoje = new Date(); hoje.setHours(0,0,0,0);
    return validade >= hoje;
  };
  const lotes = iguais.filter((item) => dataConferida(item) !== false);
  if (!lotes.length) return { estado: "ausente" as const, disponivel: 0 };
  if (lotes.some((l) => dataConferida(l) === null)) return { estado: "conferir" as const, disponivel: 0 };
  if (ingrediente.quantidade === null) return { estado: "disponivel" as const, disponivel: 0 };
  if (!ingrediente.unidade) return { estado: "conferir" as const, disponivel: 0 };
  const compativeis = lotes.filter((l) => normalizarBusca(l.tipoQuantidade) === normalizarBusca(ingrediente.unidade));
  if (!compativeis.length) return { estado: "conferir" as const, disponivel: 0 };
  const total = compativeis.reduce((a, b) => a + Number(b.quantidade || 0), 0);
  return { estado: total >= ingrediente.quantidade ? "disponivel" as const : "insuficiente" as const, disponivel: total };
}
