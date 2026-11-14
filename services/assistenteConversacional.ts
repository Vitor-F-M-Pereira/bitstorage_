/**
 * Modo de consulta local do Assistente BitStorage (sem IA).
 * Usa os NOMES REAIS cadastrados, em vez de deduzir que palavras residuais
 * da pergunta são nomes de produtos. Mantém referência à última consulta.
 * Nenhuma função modifica o Firebase.
 */
import { normalizarBusca } from "./buscaInteligente";
import { responderRanking } from "./assistenteRanking";
import { agruparProdutos, diasAteVencer, loteDescartado, type LoteEstoque, type ProdutoAgrupado } from "./lotesEstoque";
import type { ContextoAssistente, Necessidade, RespostaAssistente } from "./assistenteEstoque";

export type ContextoConversa = ContextoAssistente & { produtos?: string[] };

const formatar = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const tem = (frase: string, termos: RegExp) => termos.test(frase);
const mostrar = (itens: string[], max = 10) =>
  itens.slice(0, max).map((t) => `• ${t}`).join("\n") + (itens.length > max ? `\n…e mais ${itens.length - max}.` : "");
const finalEstoque = { fonte: "estoque" as const, rota: "/(tabs)/estoque", tituloRota: "Ver no estoque" };

// Não aceitar prefixos breves: "sal" não deve virar "salada".
// Para palavras longas aceita plural simples e um erro de digitação.
function semelhante(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 5 && b.length >= 5 && (a === `${b}s` || b === `${a}s`)) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, erros = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++erros > 1) return false;
    if (a.length === b.length) { i++; j++; } else if (a.length > b.length) i++; else j++;
  }
  return true;
}

const palavrasGenericas = new Set((
  "o a os as um uma uns umas que quem de do da dos das no na nos nas " +
  "tem temos tenho teria ter ta esta estao existe ha havia tinha " +
  "agora hoje ontem amanha ainda nosso nossa meus minhas seu sua seus suas " +
  "aqui ai la ali voce voces vc vcs gente eu nos pra para por e ou " +
  "oi ola bom boa tarde dia noite tudo bem como voce esta vai " +
  "quanto quantos quanta quantas quilo quilos kilo kilos kg grama gramas litro litros unidades " +
  "queria quero gostaria poderia consegue pode me diga falar saber saberia verifica ver " +
  "sobre daquele disso dessas daqueles desses este esse essa deste desta " +
  "estoque despensa produto produtos comida alimento alimentos coisa coisas " +
  "qual quais lote lotes validade vencer vence vencem primeiro primeira " +
  "disponivel disponiveis quantidade total ainda sobra sobrou resta restam " +
  "um pouco suficiente bastante temos la dentro tem la checar consultar"
).split(/\s+/));

/** Procura primeiro os nomes reais dos produtos. Nunca inventa um nome a partir de "lá", "oi" ou "como". */
export function localizarProdutos(fraseOriginal: string, produtos: ProdutoAgrupado[], contexto: ContextoConversa = {}) {
  const q = normalizarBusca(fraseOriginal);
  const texto = ` ${q} `;
  const tokens = q.split(" ").filter(Boolean);
  const candidatos = produtos.map((p) => {
    const nome = normalizarBusca(p.nome);
    const partes = nome.split(" ");
    const todas = partes.every((t) => tokens.some((palavra) => semelhante(palavra, t)));
    const partePrincipal = partes[0];
    const parcial = partePrincipal.length >= 3 && !palavrasGenericas.has(partePrincipal) &&
      tokens.some((t) => semelhante(t, partePrincipal));
    const exato = nome && texto.includes(` ${nome} `);
    return { p, valor: exato ? 100 + partes.length * 10 : todas ? 80 + partes.length * 10 : parcial ? 40 : 0 };
  }).filter((c) => c.valor > 0);
  if (candidatos.length) {
    const max = Math.max(...candidatos.map((c) => c.valor));
    // Se a pessoa citou apenas "arroz", mostrar as variedades. Se citou "arroz branco", não acrescentar integral.
    const exatos = candidatos.filter((c) => c.valor >= 80);
    const selecao = exatos.length ? exatos : candidatos.filter((c) => c.valor >= 40);
    return selecao.map((c) => c.p).slice(0, 12);
  }
  const referencia = tem(q, /\b(e|ele|ela|eles|elas|dele|dela|deles|delas|desse|dessa|disso|deste|daquele|la|ai|o outro|a outra|o primeiro|qual deles|qual deles|quanto tem|quanto sobrou|qual vence|e quanto)\b/) ||
    tem(q, /^(qual|quando|quanto|tem mais|e se|entao)\b/);
  if (referencia && (contexto.produto || contexto.produtos?.length)) {
    const nomes = contexto.produtos?.length ? contexto.produtos : [contexto.produto!];
    return produtos.filter((p) => nomes.some((nome) => normalizarBusca(p.nome) === normalizarBusca(nome))).slice(0, 12);
  }
  return [];
}

function infoProduto(p: ProdutoAgrupado, data: Date, detalharLotes = false): string {
  const disponivel = p.totalDisponivel > 0
    ? `${formatar(p.totalDisponivel)} ${p.tipoQuantidade} disponíveis`
    : `sem saldo apto para consumo`;
  const situacoes = [
    p.totalVencido > 0 ? `${formatar(p.totalVencido)} ${p.tipoQuantidade} vencidos (não utilizar)` : "",
    p.totalSemValidade > 0 ? `${formatar(p.totalSemValidade)} ${p.tipoQuantidade} com validade não conferida` : "",
  ].filter(Boolean);
  const aptos = p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0 &&
    (diasAteVencer(l.validade, data) ?? -1) >= 0);
  const resumoLotes = detalharLotes ? aptos.slice(0, 6).map((l) => `  – ${formatar(Number(l.quantidade))} ${p.tipoQuantidade}, validade ${l.validade}`).join("\n") : "";
  return `${p.nome}: ${disponivel}${situacoes.length ? `; ${situacoes.join("; ")}` : ""}${resumoLotes ? `\n${resumoLotes}` : ""}`;
}

export function responderNaturalmenteSemIA(
  pergunta: string,
  lotes: LoteEstoque[],
  necessidades: Necessidade[] = [],
  data = new Date(),
  contexto: ContextoConversa = {},
): RespostaAssistente {
  const q = normalizarBusca(pergunta);
  const produtos = agruparProdutos(lotes, data);
  const ranking = responderRanking(pergunta, produtos);
  if (ranking) return { fonte: "estoque", texto: ranking };
  const relacionados = localizarProdutos(pergunta, produtos, contexto);
  const unico = relacionados.length === 1 ? relacionados[0] : undefined;
  const produtoReferido = unico?.nome;
  const respostaComProduto = { ...finalEstoque, ...(produtoReferido ? { produtoReferido } : {}) };

  // Cumprimentos/small talk só se não houver informação relevante na mesma mensagem.
  const cumprimento = tem(q, /\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem)\b/);
  const conversaPessoal = tem(q, /\b(como voce esta|como vc esta|como voce ta|como vai voce|como vai vc|tudo bem com voce)\b/);
  if (conversaPessoal && !relacionados.length && !tem(q, /\b(estoque|despensa|produto|quantos|quantidade|comida|alimentos)\b/)) {
    return { fonte: "ajuda", texto: "Tudo certo por aqui! 😊 E por aí? Se quiser, também posso conferir o estoque ou ajudar com alguma função do BitStorage." };
  }

  // Dúvidas sobre onde tocar: não confundir "como está o estoque?" com "como abro o estoque?".
  const navegacaoExplicita = tem(q, /\b(onde fica|onde encontro|onde clico|qual botao|qual tela|como faco|como registrar|como cadastro|como cadastrar|como descartar|como acesso|me leva|abrir a tela|ir para a tela|como consultar|como vejo|onde registro|onde vejo)\b/);
  if (navegacaoExplicita) {
    const menus = [
      { re: /\b(consum|retir|saida|dar baixa|utiliz)\w*/, texto: "Para registrar o consumo, abra Estoque, escolha o produto e toque em Registrar consumo. O sistema prioriza os lotes que vencem primeiro.", rota: "/(tabs)/estoque", tituloRota: "Abrir estoque" },
      { re: /\b(descart|jogar fora|vencid)\w*/, texto: "Abra Estoque e expanda os lotes do produto. O botão Descartar aparece somente nos lotes vencidos; confirme a operação antes de concluir.", rota: "/(tabs)/estoque", tituloRota: "Ver lotes" },
      { re: /\b(cadastr|adicionar|entrada|doacao recebida|compra)\w*/, texto: "Entre em Cadastro para registrar uma nova entrada. Informe o produto, quantidade, origem e validade.", rota: "/(tabs)/cadastro", tituloRota: "Abrir cadastro" },
      { re: /\b(planej|refeic|cardap|calend)\w*/, texto: "No Planejamento semanal, toque no dia do calendário e informe o que será servido.", rota: "/(tabs)/planejamento", tituloRota: "Abrir planejamento" },
      { re: /\b(alert|venc|validade)\w*/, texto: "Na Central de avisos, veja os lotes perto do vencimento e os produtos com pouco estoque.", rota: "/(tabs)/avisos", tituloRota: "Ver avisos" },
      { re: /\b(histor|corrig|erro|movimenta)\w*/, texto: "No Histórico, o administrador pode consultar movimentações e corrigir um consumo registrado incorretamente.", rota: "/(tabs)/historico", tituloRota: "Abrir histórico" },
    ];
    const item = menus.find((m) => m.re.test(q));
    return item ? { fonte: "orientacao", texto: item.texto, rota: item.rota, tituloRota: item.tituloRota }
      : { fonte: "orientacao", texto: "Você pode usar Estoque para conferir produtos e lotes, Central de avisos para vencimentos e Planejamento para as refeições. Qual dessas tarefas você quer fazer?" };
  }

  const querVencidos = tem(q, /\b(vencido|vencidos|vencida|vencidas|ja venceu|fora da validade)\b/);
  const querVencimento = tem(q, /\b(vence|vencem|vencer|vencimento|validade|primeiro a vencer|qual lote|mais proximo de vencer|usar primeiro|usar antes|priorizar)\b/);
  if (querVencidos || querVencimento) {
    const base = relacionados.length ? relacionados : produtos;
    const todos = base.flatMap((p) => p.lotes.filter((l) => !loteDescartado(l) && Number(l.quantidade) > 0)
      .map((l) => ({ nome: p.nome, qtd: Number(l.quantidade), unidade: p.tipoQuantidade, validade: l.validade, dias: diasAteVencer(l.validade, data) }))
      .filter((x) => x.dias !== null && (querVencidos ? x.dias < 0 : x.dias >= 0)));
    const ordenados = todos.sort((a, b) => a.dias! - b.dias!);
    if (querVencidos) return { fonte: "estoque", texto: ordenados.length ? `Encontrei estes lotes vencidos, que não devem ser utilizados:\n${mostrar(ordenados.map((l) => `${l.nome}: ${formatar(l.qtd)} ${l.unidade} — ${l.validade}`))}` : "Não encontrei lotes vencidos com saldo entre os itens consultados.", rota: "/(tabs)/avisos", tituloRota: "Ver avisos", produtoReferido };
    const primeiro = ordenados[0];
    if (!primeiro) return { ...respostaComProduto, texto: "Não encontrei lotes com validade confirmada e saldo disponível para essa consulta." };
    const qDetalhes = tem(q, /\b(quais|lista|todos|essa semana|semana|proximos|vencendo)\b/);
    const periodo = tem(q, /\b(amanha)\b/) ? 1 : tem(q, /\b(hoje)\b/) ? 0 : tem(q, /\b(mes)\b/) ? 30 : 7;
    const lista = qDetalhes && !relacionados.length ? ordenados.filter((x) => x.dias! <= periodo) : ordenados.slice(0, 4);
    return { ...respostaComProduto, texto: lista.length
      ? `O lote que vence primeiro é de ${primeiro.nome}: ${formatar(primeiro.qtd)} ${primeiro.unidade}, validade ${primeiro.validade}.\n${lista.length > 1 ? `\nOutros lotes próximos:\n${mostrar(lista.slice(1).map((l) => `${l.nome}: ${formatar(l.qtd)} ${l.unidade} — ${l.validade}`), 5)}` : ""}`.trim()
      : `Não encontrei lotes vencendo nos próximos ${periodo} dias.`, rota: "/(tabs)/avisos", tituloRota: "Ver avisos" };
  }

  const citouFalta = tem(q, /\b(falta|faltando|acabou|nao tem|nao temos|zerado|em falta|precisa repor|repor)\b/);
  if (!relacionados.length && citouFalta) {
    const zerados = produtos.filter((p) => p.totalDisponivel === 0).map((p) => p.nome);
    const nomes = new Set(produtos.map((p) => normalizarBusca(p.nome)));
    const naoCadastrados = necessidades.filter((n) => !!n.nome && !nomes.has(normalizarBusca(n.nome))).map((n) => `${n.nome} (prioritário)`);
    const faltando = [...zerados, ...naoCadastrados];
    return { fonte: "estoque", texto: faltando.length ? `Estes itens merecem atenção:\n${mostrar(faltando)}` : "Não encontrei itens cadastrados com saldo zerado. Pode haver produtos necessários que ainda não foram cadastrados; confira os Itens Prioritários.", rota: "/(tabs)/doacoes", tituloRota: "Ver itens prioritários" };
  }
  if (!relacionados.length && tem(q, /\b(baixo|baixa|acabando|pouco|pouca|precisam de reposicao|menos de)\b/)) {
    const baixos = produtos.filter((p) => p.totalDisponivel > 0 && p.totalDisponivel < 10);
    return { fonte: "estoque", texto: baixos.length ? `Estes produtos estão com menos de 10 na unidade cadastrada:\n${mostrar(baixos.map((p) => infoProduto(p, data)))}` : "Não encontrei produtos com saldo positivo abaixo de 10 nas unidades cadastradas.", rota: "/(tabs)/doacoes", tituloRota: "Ver itens prioritários" };
  }

  if (relacionados.length) {
    const detalhes = tem(q, /\b(lotes|lote|vencimentos|validade|detalhes|datas|divide|dividido)\b/);
    const itens = relacionados.map((p) => infoProduto(p, data, detalhes));
    let intro = cumprimento ? "Oi! " : "";
    if (relacionados.length > 1) intro += "Olhei os produtos que você mencionou:\n";
    return { ...respostaComProduto, texto: intro + itens.join("\n\n") };
  }

  const consultaEstoque = tem(q, /\b(estoque|despensa|alimentos|produtos|comida|temos|disponivel|disponiveis)\b/);
  if (consultaEstoque) {
    const aptos = produtos.filter((p) => p.totalDisponivel > 0);
    const somaNaoMisturada = aptos.length;
    const descricao = aptos.length ? mostrar(aptos.slice(0, 7).map((p) => infoProduto(p, data)), 7) : "Nenhum produto com saldo apto para consumo foi encontrado.";
    return { fonte: "estoque", texto: `No momento, encontrei ${somaNaoMisturada} tipos de produto com saldo disponível na despensa.\n${descricao}\n\nQuer que eu confira algum produto específico?`, rota: "/(tabs)/estoque", tituloRota: "Abrir estoque" };
  }
  if (cumprimento && q.split(" ").length < 8) return { fonte: "ajuda", texto: "Oi! Tudo bem? Posso conferir a despensa ou ajudar você a encontrar alguma função do BitStorage." };
  if (tem(q, /\b(obrigad|valeu|agradec)\w*/)) return { fonte: "ajuda", texto: "Por nada! Se precisar conferir mais alguma coisa, é só perguntar." };
  return { fonte: "ajuda", texto: "Pode me explicar um pouquinho mais o que você precisa? Posso ajudar com produtos, lotes, validades, consumo e planejamento no BitStorage." };
}
