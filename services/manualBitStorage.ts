/** Ajuda baseada nas telas reais do BitStorage. Não realiza nenhuma operação. */
import { normalizarBusca } from "./buscaInteligente";
export type PerfilAjuda = "administrador" | "cozinheiro" | "doador";
export type Tutorial = { id: string; titulo: string; termos: RegExp; perfis: PerfilAjuda[]; rota?: string; passos: string[] };

export const TUTORIAIS_BITSTORAGE: Tutorial[] = [
  { id: "consultar", titulo: "Consultar o estoque", termos: /\b(consultar|visualizar|ver|achar|localizar|pesquisar|buscar)\b.*\b(estoque|produtos|alimentos|lotes)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/estoque", passos: ["Abra Estoque no menu.", "Use a busca pelo nome do produto ou os filtros.", "Toque no cartão do produto e escolha Ver lotes e validades para conferir quantidades, origem e vencimento."] },
  { id: "consumo", titulo: "Registrar consumo", termos: /\b(consumir|consumo|utilizar|usar|retirar|retirada|dar baixa|saida|registrar uso)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/estoque", passos: ["Abra Estoque e encontre o produto.", "Expanda Ver lotes e validades e toque em Registrar consumo (primeiro a vencer).", "Informe a quantidade e confira a distribuição entre os lotes.", "Confirme a retirada. O BitStorage prioriza automaticamente os lotes aptos que vencem primeiro."] },
  { id: "descarte", titulo: "Descartar lote vencido", termos: /\b(descartar|descarte|jogar fora|vencido|vencidos)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/estoque", passos: ["Abra Estoque e expanda o produto.", "Encontre o lote vencido em Ver lotes e validades.", "Use Descartar este lote vencido, informe o motivo e confirme.", "O sistema zera o lote e registra o descarte no histórico; o botão não aparece nos lotes ainda válidos."] },
  { id: "cadastrar", titulo: "Cadastrar um produto", termos: /\b(cadastrar|cadastro|registrar|adicionar|incluir)\b.*\b(produto|alimento|item|compra|entrada|estoque)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/cadastro", passos: ["No menu, entre em Cadastro.", "Informe nome do produto, categoria, quantidade, unidade, origem e validade.", "Revise os dados e conclua o cadastro.", "Se houver o mesmo produto com outra validade, o estoque mostrará um novo lote no mesmo cartão."] },
  { id: "editar", titulo: "Editar produto do estoque", termos: /\b(editar|corrigir|alterar|modificar|mudar)\b.*\b(produto|alimento|estoque|lote|validade|quantidade)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/estoque", passos: ["Abra Estoque e expanda o produto e seu lote.", "Use a opção Editar do lote correspondente.", "Corrija os campos e salve.", "Para um consumo registrado errado, use a correção no Histórico com autorização de administrador."] },
  { id: "excluir", titulo: "Excluir item do estoque", termos: /\b(excluir|apagar|remover|deletar)\b.*\b(produto|alimento|item|lote|estoque)\b/, perfis: ["administrador"], rota: "/(tabs)/estoque", passos: ["Entre em Estoque e encontre o lote.", "Abra as opções do lote e escolha Excluir (disponível para administradores).", "Leia a confirmação e conclua somente se for necessário.", "Para produtos vencidos, prefira Descartar: essa ação preserva o registro histórico."] },
  { id: "planejamento", titulo: "Planejar refeições", termos: /\b(planejar|planejamento|refeicao|refeicoes|cardapio|calendario|almoco|jantar)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/planejamento", passos: ["Abra Planejamento da cozinha no menu.", "Escolha o mês e toque no dia desejado do calendário.", "Registre o que será servido e, se quiser, confira os ingredientes disponíveis.", "Salve o planejamento. Ele não retira produtos automaticamente do estoque."] },
  { id: "alertas", titulo: "Consultar avisos", termos: /\b(alertas?|vencimentos?|vencer|vence hoje|acabando|estoque baixo|validade)\b/, perfis: ["administrador", "cozinheiro"], rota: "/(tabs)/avisos", passos: ["Abra Central de avisos no menu.", "Confira os lotes próximos do vencimento, vencidos e produtos com baixo estoque.", "Abra o produto no Estoque para examinar os lotes antes de qualquer ação."] },
  { id: "historico", titulo: "Histórico e correção de consumo", termos: /\b(historico|movimentacoes|movimentacao|corrigir uso|erro no consumo|consumo errado|corrigir saida)\b/, perfis: ["administrador"], rota: "/(tabs)/historico", passos: ["Abra Histórico e selecione o período.", "Expanda Movimentações e correções.", "Encontre o consumo incorreto e selecione sua correção.", "Informe a quantidade correta e o motivo. O saldo é ajustado e a movimentação original é preservada."] },
  { id: "receber", titulo: "Avaliar e receber doações", termos: /\b(avaliar|aprovar|recusar|receber|recebimento|confirmar)\b.*\b(doacao|doacoes|solicitacao|solicitacoes)\b/, perfis: ["administrador"], rota: "/(tabs)/solicitacoes_doacao", passos: ["Abra Avaliar doações no menu administrativo.", "Selecione uma solicitação pendente para aceitar ou recusar, preenchendo os campos pedidos.", "Quando a doação for entregue, use Registrar recebimento / Confirmar doação.", "Confira quantidade, categoria e validade: o recebimento cria o lote correspondente no estoque."] },
  { id: "doar", titulo: "Como fazer uma doação", termos: /\b(doar|doacao|doacoes|ser doador|quero ajudar|oferecer alimento|cadastrar doacao)\b/, perfis: ["administrador", "cozinheiro", "doador"], passos: ["Na tela inicial, entre pela Área do Doador e crie uma conta ou entre com a sua.", "Confirme o e-mail pelo link de verificação, se solicitado.", "Na área do doador, toque em Doar / Cadastrar doação.", "Informe o produto e a quantidade e envie a solicitação.", "Acompanhe o andamento pelo Histórico da área do doador. Não existe mais a opção de doar sem conta."] },
  { id: "usuarios", titulo: "Gerenciar usuários", termos: /\b(usuarios|usuario|conta|contas|inativar|desativar|reativar)\b/, perfis: ["administrador"], rota: "/(tabs)/usuarios", passos: ["Abra Usuários no menu administrativo.", "Encontre a conta pelo nome, e-mail ou filtros.", "Use Editar para ajustar os dados ou Desativar para bloquear o acesso sem apagar o histórico.", "Para reativar um doador, é preciso reiniciar a verificação de e-mail no Firebase Authentication pelo serviço administrativo."] },
];

/** Só retorna rotas e passos permitidos ao perfil informado. */
export function encontrarTutorial(pergunta: string, perfil: PerfilAjuda): Tutorial | null {
  const q = normalizarBusca(pergunta);
  if (!/\b(como|onde|qual tela|qual botao|passo|ajuda|ensina|explica|faco|procedimento|tutorial|aprender|para|posso)\b/.test(q)) return null;
  // Corrigir consumo não é a mesma ação que registrar uma nova retirada.
  const corrigirConsumo = /\b(corrigir|corrijo|corrige|correcao|erro|errado)\b/.test(q) && /\b(consumo|consumido|saida|retirada|uso)\b/.test(q);
  if (corrigirConsumo) return perfil === "administrador" ? TUTORIAIS_BITSTORAGE.find((t) => t.id === "historico") || null : null;
  const candidatos = TUTORIAIS_BITSTORAGE.filter((t) => t.perfis.includes(perfil) && t.termos.test(q));
  return candidatos[0] || null;
}
export function formatarTutorial(t: Tutorial): string {
  return `${t.titulo}:\n${t.passos.map((p, i) => `${i + 1}. ${p}`).join("\n")}`;
}
export function manualParaIA(perfil: PerfilAjuda): string {
  return TUTORIAIS_BITSTORAGE.filter((t) => t.perfis.includes(perfil)).map((t) => ({
    assunto: t.titulo, passos: t.passos, rota: t.rota?.replace("/(tabs)/", "") || "",
  })).map((t) => JSON.stringify(t)).join("\n");
}
