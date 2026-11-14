import { normalizarBusca } from "./buscaInteligente";
import { agruparProdutos, diasAteVencer, loteDescartado, LoteEstoque, ProdutoAgrupado } from "./lotesEstoque";

export type RespostaAssistente = {
  texto: string;
  fonte: "estoque" | "orientacao" | "ajuda";
  rota?: string;
  tituloRota?: string;
  /** Permite entender perguntas de continuação, sem inventar um produto. */
  produtoReferido?: string;
};
export type ContextoAssistente = { produto?: string };
export type Necessidade = { nome?: string; tipoQuantidade?: string; manual?: boolean; [campo: string]: any };

export const PERGUNTAS_RAPIDAS = [
  "Quanto arroz temos?",
  "O que vence esta semana?",
  "Quais produtos estão acabando?",
  "O que está em falta?",
  "Onde registro um consumo?",
  "Como vejo os lotes?",
];

const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const rx = (texto: string, expressao: RegExp) => expressao.test(texto);
const resumo = (p: ProdutoAgrupado) => `${p.nome}: ${numero(p.totalDisponivel)} ${p.tipoQuantidade}`;
const lista = (itens: string[], limite = 12) =>
  itens.slice(0, limite).map((item) => `• ${item}`).join("\n") +
  (itens.length > limite ? `\n…e mais ${itens.length - limite}. Consulte a tela para ver todos.` : "");

/** Todas as variantes de termos genéricos são removidas ANTES da busca de produtos. */
const PALAVRAS_COMUNS = new Set((
  "o a os as um uma uns umas de da do das dos no na nos nas em por para pra com " +
  "e ou que qual quais quanto quantos quanta quantas quantidade quantia total " +
  "eu voce voces vc vcs nos nossa nosso nossas nossos gente pessoal pessoalmente " +
  "tem temos tenho ta tao esta estao esta ai aqui ha haver existe existem nao " +
  "me meu minha seus sua suas diz diga falar fale conta conte saber queria gostaria quero " +
  "preciso precisando pode poderia podem podemos consegue conseguem " +
  "mostrar mostre mostra ver olhar conferir consultar procura procurar buscar " +
  "agora hoje ainda atualmente disponivel disponiveis saldo saldos guardado guardados " +
  "estoque despensa sistema bitstorage item itens alimento alimentos produto produtos " +
  "kg kgs kilo kilos quilo quilos quilograma quilogramas kilograma kilogramas " +
  "g gr grama gramas gr litro litros l lt litros ml mililitro mililitros " +
  "un unidade unidades caixa caixas pacote pacotes pct " +
  "quanto custa so somente mesmo realmente porfavor favor me informe semana mes amanha ontem quando " +
  "sobrou sobra sobram resta restam restou tem algum alguma tem alguma tem algum vence vencem vencer vencendo vencido vencidos vencida vencidas lote lotes primeiro primeira antes depois mais perto proximo proximos proxima proximas validade vencimento"
).split(/\s+/));

function obterTermo(texto: string): string {
  return normalizarBusca(texto).split(" ")
    .filter((palavra) => !!palavra && !PALAVRAS_COMUNS.has(palavra) && !/^\d+$/.test(palavra))
    .join(" ").trim();
}

const GUIAS = [
  { padrao: /consum|retir|dar baixa|saida|dar saida|utiliz|usar alimento/, rota: "/(tabs)/estoque", titulo: "Abrir estoque", texto: "Entre em Estoque, localize o produto e escolha 'Registrar consumo'. O BitStorage sugere primeiro o lote que vence antes (FEFO). Confira as quantidades e confirme." },
  { padrao: /descart|jogar fora|vencido/, rota: "/(tabs)/estoque", titulo: "Ver lotes", texto: "Em Estoque, abra os lotes do produto. O botão de descarte aparece apenas para lotes vencidos com saldo. É necessário confirmar e justificar." },
  { padrao: /cadastr|registrar aliment|nova doacao|nova compra|entrada/, rota: "/(tabs)/cadastro", titulo: "Abrir cadastro", texto: "Abra Cadastro para adicionar um produto recebido por compra ou doação. Informe a quantidade, unidade e validade. Cada entrada permanece como lote separado." },
  { padrao: /alert|venciment|validade/, rota: "/(tabs)/avisos", titulo: "Ver avisos", texto: "Entre na Central de avisos para conferir produtos com estoque baixo e lotes próximos do vencimento ou vencidos." },
  { padrao: /histor|corrig|erro|movimentac/, rota: "/(tabs)/historico", titulo: "Abrir histórico", texto: "A correção de um consumo incorreto fica em Histórico > Movimentações e correções e é reservada ao administrador." },
  { padrao: /planej|cardap|refeic|calend/, rota: "/(tabs)/planejamento", titulo: "Abrir planejamento", texto: "Abra Planejamento semanal, toque na data no calendário e descreva o que será servido. O planejamento não desconta alimentos automaticamente." },
  { padrao: /falta|prioritari|necessidad/, rota: "/(tabs)/doacoes", titulo: "Ver itens prioritários", texto: "Em Itens Prioritários, confira as necessidades cadastradas pela ONG." },
  { padrao: /estoque|produto|lote/, rota: "/(tabs)/estoque", titulo: "Abrir estoque", texto: "Abra Estoque, pesquise pelo nome e expanda 'Ver lotes e validades' para consultar todas as quantidades e origens." },
];

function distanciaUm(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a === b) return true;
  if (a.length > b.length) return distanciaUm(b, a);
  let i = 0, j = 0, erros = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++erros > 1) return false;
    if (a.length === b.length) { i++; j++; } else j++;
  }
  return true;
}

/** Pontuação conservadora: nunca considera 'sal' equivalente a 'salada'. */
function pontuarProduto(termo: string, nome: string): number {
  const pedido = normalizarBusca(termo);
  const produto = normalizarBusca(nome);
  if (!pedido || !produto) return 0;
  if (pedido === produto) return 200;
  const termos = pedido.split(" ");
  const partes = produto.split(" ");
  if (!termos.every((t) => partes.some((p) => t === p || (t.length >= 5 && p.length >= 5 && distanciaUm(t, p))))) return 0;
  return 80 + termos.length * 15 - Math.max(0, partes.length - termos.length) * 2;
}

/** Se o usuário citar dois produtos, exibimos ambos; para um nome completo, preferimos o exato. */
function encontrarProdutos(termo: string, produtos: ProdutoAgrupado[]): ProdutoAgrupado[] {
  if (!termo) return [];
  const pontuados = produtos.map((p) => ({ p, score: pontuarProduto(termo, p.nome) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.p.nome.localeCompare(b.p.nome, "pt-BR"));
  if (pontuados.length) return pontuados.slice(0, 8).map(({ p }) => p);
  const pedacos = normalizarBusca(termo).split(" ").filter((t) => t.length >= 3);
  if (pedacos.length < 2) return [];
  const achados = produtos.filter((p) => pedacos.some((t) => pontuarProduto(t, p.nome) > 0));
  // Somente aceita busca múltipla se todas as palavras citadas correspondem a algum produto.
  if (!pedacos.every((t) => achados.some((p) => pontuarProduto(t, p.nome) > 0))) return [];
  return achados.slice(0, 8);
}

function detalhesProduto(p: ProdutoAgrupado, hoje: Date): string {
  const lotes = p.lotes
    .filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0 && (diasAteVencer(l.validade, hoje) ?? -1) >= 0)
    .slice(0, 5)
    .map((l) => `  – ${numero(Number(l.quantidade))} ${p.tipoQuantidade}, vence em ${l.validade}`);
  return `${resumo(p)}${p.totalVencido ? `; vencidos (não utilizar): ${numero(p.totalVencido)} ${p.tipoQuantidade}` : ""}${p.totalSemValidade ? `; validade não conferida: ${numero(p.totalSemValidade)} ${p.tipoQuantidade}` : ""}${lotes.length ? `\n${lotes.join("\n")}` : ""}`;
}

/**
 * Fonte de verdade: documentos 'alimentos' agrupados por produto, com validação de lotes.
 * Não grava nada nem recomenda consumir itens vencidos/sem validade confirmada.
 */
export function responderComEstoque(
  pergunta: string,
  lotes: LoteEstoque[],
  necessidades: Necessidade[] = [],
  hoje: Date = new Date(),
  contexto: ContextoAssistente = {},
): RespostaAssistente | null {
  const q = normalizarBusca(pergunta);
  if (!q) return null;
  const produtos = agruparProdutos(lotes, hoje);
  const comSaldo = produtos.filter((p) => p.totalDisponivel > 0);
  const termo = obterTermo(q);
  const referenciaAnterior = !!contexto.produto && rx(q, /^(e\b|mas\b)|\b(dele|dela|desse|dessa|quanto ainda|quando|qual lote|qual a validade|qual e a validade)\b/) && !rx(q, /\b(o que|quais produtos|todos os lotes)\b/);
  const termoConsultado = termo || (referenciaAnterior ? contexto.produto || "" : "");
  const segmentos = q.split(/\s+(?:e|ou)\s+/).map(obterTermo).filter(Boolean);
  const gruposEncontrados = segmentos.map((parte) => encontrarProdutos(parte, produtos));
  const variosProdutos = segmentos.length > 1 && gruposEncontrados.every((grupo) => grupo.length > 0);
  const relacionados = variosProdutos
    ? [...new Map(gruposEncontrados.flat().map((p) => [p.chave, p])).values()].slice(0, 8)
    : encontrarProdutos(termoConsultado, produtos);
  const produtoReferido = relacionados.length === 1 ? relacionados[0].nome : undefined;
  const comRota = { fonte: "estoque" as const, rota: "/(tabs)/estoque", tituloRota: "Ver no estoque", produtoReferido };

  if (rx(q, /\b(oi|ola|bom dia|boa tarde|boa noite|ajuda|o que voce faz)\b/) && !relacionados.length) {
    return { fonte: "ajuda", texto: "Olá! Pode perguntar naturalmente, por exemplo: 'Quantos quilos de arroz temos?', 'E qual lote vence primeiro?' ou 'Onde registro o consumo?'. Consulto os dados reais da despensa e posso abrir as telas para você." };
  }

  // Navegação: precisa ter intenção explícita de localizar um botão ou realizar uma operação.
  if (rx(q, /\b(onde|como|qual tela|qual botao|abrir|acessar|ir para|me leva|navegar)\b/) && !rx(q, /\b(quanto|quantos|quantas)\b/)) {
    const guia = GUIAS.find((g) => g.padrao.test(q));
    if (guia) return { texto: guia.texto, fonte: "orientacao", rota: guia.rota, tituloRota: guia.titulo };
    return { fonte: "ajuda", texto: "Posso te levar a Estoque, Cadastro, Central de avisos, Planejamento, Histórico ou Itens Prioritários. Qual tarefa você quer realizar?", rota: "/(tabs)/estoque", tituloRota: "Abrir estoque" };
  }

  const querVencidos = rx(q, /\b(vencidos?|vencidas?|fora da validade|passou da validade)\b/);
  if (querVencidos) {
    const base = relacionados.length ? relacionados : produtos;
    const vencidos = base.flatMap((p) => p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0 && diasAteVencer(l.validade, hoje) !== null && diasAteVencer(l.validade, hoje)! < 0)
      .map((l) => `${p.nome}: ${numero(Number(l.quantidade))} ${p.tipoQuantidade}, venceu em ${l.validade}`));
    return { fonte: "estoque", texto: vencidos.length ? `Estes ${vencidos.length} lote(s) estão vencidos e não devem ser consumidos:\n${lista(vencidos)}` : "Não encontrei lotes vencidos com saldo nos produtos consultados.", rota: "/(tabs)/avisos", tituloRota: "Ver avisos", produtoReferido };
  }

  if (rx(q, /\b(vence|vencem|vencer|vencimento|validade|venceriam|vencendo)\b/)) {
    const diasPedidos = /\b(\d{1,2})\s*dias?\b/.exec(q);
    const prazo = diasPedidos ? Math.min(Number(diasPedidos[1]), 90) : rx(q, /\b(amanha)\b/) ? 1 : rx(q, /\b(hoje)\b/) ? 0 : rx(q, /\b(mes|30 dias)\b/) ? 30 : 7;
    const base = relacionados.length ? relacionados : produtos;
    const proximos = base.flatMap((p) => p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0)
      .map((l) => ({ l, p, dias: diasAteVencer(l.validade, hoje) }))
      .filter(({ dias }) => dias !== null && dias >= 0 && dias <= prazo)
      .map(({ p, l, dias }) => ({ dias: dias!, texto: `${p.nome}: ${numero(Number(l.quantidade))} ${p.tipoQuantidade}, vence em ${l.validade}` })))
      .sort((a, b) => a.dias - b.dias);
    return { fonte: "estoque", texto: proximos.length ? `Encontrei ${proximos.length} lote(s) que vencem nos próximos ${prazo} dias:\n${lista(proximos.map((p) => p.texto))}\n\nPriorize os lotes que vencem primeiro.` : `Não encontrei lotes aptos vencendo nos próximos ${prazo} dias${relacionados.length ? " para esse produto" : ""}.`, rota: "/(tabs)/avisos", tituloRota: "Ver avisos", produtoReferido };
  }

  // Uma consulta explícita sobre falta DE UM PRODUTO não pode virar uma lista de todos.
  const perguntaFalta = rx(q, /\b(falta|faltando|acabou|zerado|zerados|sem|nao temos|nao tem)\b/);
  if (perguntaFalta && relacionados.length) {
    return { ...comRota, texto: relacionados.map((p) => p.totalDisponivel > 0
      ? `Temos ${numero(p.totalDisponivel)} ${p.tipoQuantidade} de ${p.nome} aptos para uso.`
      : `${p.nome} está sem saldo apto para uso. Isso não confirma que não existam lotes vencidos ou com validade não conferida.`).join("\n") };
  }
  if (rx(q, /\b(falta|faltando|acabou|zerado|zerados|em falta|necessidade|necessidades)\b/) && (!termo || rx(q, /\b(o que|quais|lista|todos)\b/))) {
    const zerados = produtos.filter((p) => p.totalDisponivel <= 0);
    const jaCitados = new Set(produtos.map((p) => normalizarBusca(p.nome)));
    const manuais = necessidades.filter((i) => i.nome && !jaCitados.has(normalizarBusca(i.nome)))
      .map((i) => `${i.nome} (necessidade cadastrada)`);
    const nomes = [...zerados.map((p) => `${p.nome} (sem saldo apto)`), ...manuais];
    return { fonte: "estoque", texto: nomes.length ? `Estes itens registrados precisam de atenção:\n${lista(nomes)}` : "Não encontrei produtos cadastrados sem saldo apto. Confira Itens Prioritários para outras necessidades da ONG.", rota: "/(tabs)/doacoes", tituloRota: "Ver itens prioritários" };
  }

  if (rx(q, /\b(baixo|baixa|acabando|pouco|pouca|repor|reposicao)\b/) && !relacionados.length) {
    const baixos = produtos.filter((p) => p.totalDisponivel > 0 && p.totalDisponivel < 10).sort((a, b) => a.totalDisponivel - b.totalDisponivel);
    return { fonte: "estoque", texto: baixos.length ? `Estes ${baixos.length} produtos estão abaixo de 10 na unidade cadastrada:\n${lista(baixos.map(resumo))}` : "Não há produtos com saldo apto entre 0 e 10 nas unidades cadastradas. Confira também Itens Prioritários.", rota: "/(tabs)/doacoes", tituloRota: "Abrir itens prioritários" };
  }

  if (rx(q, /\b(o que|quais|lista|listar|todos|resumo|mostrar)\b/) && rx(q, /\b(estoque|temos|disponiveis|produtos|alimentos|despensa)\b/) && !relacionados.length) {
    return { fonte: "estoque", texto: comSaldo.length ? `Temos ${comSaldo.length} produto(s) com saldo apto para uso:\n${lista([...comSaldo].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(resumo))}` : "Não encontrei produtos com saldo apto no estoque consultado.", rota: "/(tabs)/estoque", tituloRota: "Ver estoque" };
  }

  // Perguntas abertas são encaminhadas à IA somente se estiver ativada no servidor.
  if (rx(q, /\b(receita|receitas|refeicao|refeicoes|cardapio|sugestao|sugestoes|preparar|cozinhar|almoco|jantar)\b/)) return null;

  // Aceita 'arroz', 'tem arroz?', 'quantos kilos de arroz nós temos?', e continuação.
  if (relacionados.length && (termo || contexto.produto)) {
    return { ...comRota, texto: relacionados.map((p) => detalhesProduto(p, hoje)).join("\n\n") + "\n\nSó conto no saldo disponível os lotes não vencidos e com validade conferida." };
  }

  if (rx(q, /\b(tem|temos|tenho|existe|quanto|quantos|quantas|disponivel|saldo|produto|estoque|sobrou|resta|restam|ha)\b/) && termo) {
    return { fonte: "estoque", texto: `Não encontrei um produto chamado “${termo}” no estoque cadastrado. Tente um nome mais curto ou pesquise na tela de Estoque.`, rota: "/(tabs)/estoque", tituloRota: "Pesquisar no estoque" };
  }
  return null;
}
